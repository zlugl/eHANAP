import type express from 'express';
import { extractTextFromPayload } from '../services/documentParser.js';
import { parseResumeWithAi, analyzeResumeAtsWithAi } from '../services/aiResumeService.js';
import { extractResumeInfoFromText } from '../../src/utils/resumeExtractorCore.js';

const MAX_REMOTE_RESUME_BYTES = 10 * 1024 * 1024;
const REMOTE_FETCH_TIMEOUT_MS = 10_000;
const SUPABASE_STORAGE_PATH_PREFIX = '/storage/v1/object/';

async function readResponseWithByteLimit(resp: Response, maxBytes: number): Promise<Buffer> {
  const contentLengthHeader = resp.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      await resp.body?.cancel().catch(() => undefined);
      throw new Error('Remote resume exceeds maximum allowed size.');
    }
  }

  if (resp.body && typeof resp.body.getReader === 'function') {
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => undefined);
            throw new Error('Remote resume exceeds maximum allowed size.');
          }
          chunks.push(value);
        }
      }
      return Buffer.concat(chunks, totalBytes);
    } finally {
      reader.releaseLock();
    }
  }

  const arrBuf = await resp.arrayBuffer();
  if (arrBuf.byteLength > maxBytes) {
    throw new Error('Remote resume exceeds maximum allowed size.');
  }
  return Buffer.from(arrBuf);
}

/**
 * Health check handler returning eHANAP Oriental Mindoro PESO cloud status.
 */
export const handleHealthCheck: express.RequestHandler = (req, res) => {
  res.json({ status: 'ok', system: 'eHANAP Oriental Mindoro PESO Cloud Backend' });
};

/**
 * Resume parsing controller handler.
 * Decodes uploaded resume/bio-data documents, orchestrates Gemini extraction,
 * and seamlessly provides deterministic fallback.
 */
export const handleResumeParsing: express.RequestHandler = async (req, res) => {
  try {
    const payload = req.body || {};
    const parsed = await extractTextFromPayload(payload);
    const result = await parseResumeWithAi(
      payload,
      parsed.extractedText,
      parsed.buffer,
      { isPdf: parsed.isPdf, isDocx: parsed.isDocx, isImage: parsed.isImage }
    );
    return res.json(result);
  } catch {
    // Safe fallback extraction even in exceptional circumstances
    const fallback = extractResumeInfoFromText(
      req.body?.fileText || req.body?.fileContent || '',
      req.body?.fileName
    );
    return res.json({
      success: true,
      source: 'fallback-safe',
      extracted: fallback,
    });
  }
};

/**
 * ATS Resume Check controller handler.
 * Accepts either an uploaded resume file (base64/text or same-origin Supabase Storage URL)
 * or a saved Built Resume payload, optionally scoped to a target job vacancy or custom role,
 * and returns structured ATS analysis. Rejects empty submissions strictly with HTTP 400.
 */
export const handleAtsResumeCheck: express.RequestHandler = async (req, res) => {
  try {
    const payload = { ...(req.body || {}) };

    // If an uploaded resume was passed as a Supabase Storage URL without base64, fetch it safely
    if (!payload.fileBase64 && typeof payload.fileUrl === 'string' && payload.fileUrl.startsWith('https://')) {
      const configuredSupabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
      if (configuredSupabaseUrl) {
        try {
          const allowedUrl = new URL(configuredSupabaseUrl);
          const parsedFileUrl = new URL(payload.fileUrl);
          if (
            parsedFileUrl.protocol === 'https:' &&
            parsedFileUrl.host === allowedUrl.host &&
            parsedFileUrl.pathname.startsWith(SUPABASE_STORAGE_PATH_PREFIX)
          ) {
            const remoteResp = await fetch(parsedFileUrl.toString(), {
              redirect: 'error',
              signal: AbortSignal.timeout(REMOTE_FETCH_TIMEOUT_MS),
            });
            if (remoteResp.ok) {
              const fileBuffer = await readResponseWithByteLimit(remoteResp, MAX_REMOTE_RESUME_BYTES);
              payload.fileBase64 = fileBuffer.toString('base64');
              payload.mimeType = payload.mimeType || remoteResp.headers.get('content-type') || undefined;
            }
          }
        } catch {
          // Fail closed on invalid URL, redirect, timeout, or oversized response
        }
      }
    }

    const hasFilePayload = Boolean(
      payload.fileBase64 || payload.fileData || payload.base64Data || payload.fileText || payload.fileContent
    );
    const parsed = hasFilePayload
      ? await extractTextFromPayload(payload)
      : { extractedText: payload.resumeText || '', buffer: null, isPdf: false, isDocx: false, isImage: false };

    const profileObj = payload.profile && typeof payload.profile === 'object' ? payload.profile : null;
    const hasMeaningfulProfile = Boolean(
      profileObj &&
        ((profileObj.firstName || '').trim() ||
          (profileObj.lastName || '').trim() ||
          (profileObj.professionalSummary || '').trim() ||
          (profileObj.primaryDegree || '').trim() ||
          (Array.isArray(profileObj.technicalSkills) && profileObj.technicalSkills.length > 0) ||
          (Array.isArray(profileObj.education) && profileObj.education.length > 0) ||
          (Array.isArray(profileObj.workExperience) && profileObj.workExperience.length > 0))
    );

    if (!parsed.extractedText.trim() && !parsed.buffer && !hasMeaningfulProfile) {
      return res.status(400).json({
        success: false,
        error: 'No resume content provided. Please upload a resume file or save a Built Resume first.',
      });
    }

    const result = await analyzeResumeAtsWithAi(payload, parsed.extractedText, parsed.buffer, {
      isPdf: parsed.isPdf,
      isDocx: parsed.isDocx,
      isImage: parsed.isImage,
    });
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Unable to complete ATS resume check right now. Please try again.',
    });
  }
};
