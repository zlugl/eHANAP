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

export const handleEnhanceResumeBullets = async (req: express.Request, res: express.Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const sectionType = String(body.sectionType || 'experience').trim().toLowerCase();
    const roleOrTitle = String(body.title || '').trim();
    const organization = String(body.organization || '').trim();
    const rawNotes = String(body.notes || '').trim();

    if (!rawNotes || rawNotes.length < 5) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a short note or draft before using Polish with AI.',
      });
    }

    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: 'AI polishing service is currently unavailable. You can still edit and export your resume manually.',
      });
    }

    const prompt =
      sectionType === 'summary'
        ? `Rewrite the following job seeker notes into a concise 2-3 sentence ATS-friendly Professional Summary. Rules: Do NOT invent employers, tools, degrees, or metrics. Avoid first-person pronouns ("I", "my", "me"). Preserve exact hard-skill keywords. Return ONLY a strict JSON array containing 1 plain-text string.\n\nRole/Headline: ${roleOrTitle}\nNotes: ${rawNotes}`
        : `Rewrite the following raw notes into 2 to 4 concise ATS-friendly resume bullet points using Action Verb + Task + Impact format. Rules: Do NOT invent employers, tools, degrees, or metrics. Avoid first-person pronouns ("I", "my", "me"). Preserve exact hard-skill keywords and acronyms. Return ONLY a strict JSON array of plain-text strings with no leading bullet symbols.\n\nSection: ${sectionType}\nRole/Title: ${roleOrTitle}\nOrganization: ${organization}\nNotes: ${rawNotes}`;

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!geminiResp.ok) {
      return res.status(502).json({
        success: false,
        error: 'AI service returned an error. Please try again or edit manually.',
      });
    }

    const payload: any = await geminiResp.json();
    const rawText = String(payload?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const match = rawText.match(/\[[\s\S]*\]/);
      parsed = match ? JSON.parse(match[0]) : [];
    }

    const bullets = Array.isArray(parsed)
      ? parsed
          .map((item) => String(item || '').replace(/^[•\-*]\s*/, '').trim())
          .filter((s) => s.length > 0)
          .slice(0, 4)
      : [];

    if (bullets.length === 0) {
      return res.status(502).json({
        success: false,
        error: 'AI did not return valid suggestions. Please refine your notes and try again.',
      });
    }

    return res.json({ success: true, bullets });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to polish resume text.',
    });
  }
};
