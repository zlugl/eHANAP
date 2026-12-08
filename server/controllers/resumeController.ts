import type express from 'express';
import { extractTextFromPayload } from '../services/documentParser';
import { parseResumeWithAi, analyzeResumeAtsWithAi } from '../services/aiResumeService';
import { extractResumeInfoFromText } from '../../src/utils/resumeExtractorCore';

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
          const allowedHost = new URL(configuredSupabaseUrl).host;
          const fileHost = new URL(payload.fileUrl).host;
          if (fileHost === allowedHost) {
            const remoteResp = await fetch(payload.fileUrl);
            if (remoteResp.ok) {
              const arrBuf = await remoteResp.arrayBuffer();
              payload.fileBase64 = Buffer.from(arrBuf).toString('base64');
              payload.mimeType = payload.mimeType || remoteResp.headers.get('content-type') || undefined;
            }
          }
        } catch {
          // Ignore invalid remote URL and continue validation below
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
