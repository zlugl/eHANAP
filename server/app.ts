import express from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { handleHealthCheck, handleResumeParsing, handleAtsResumeCheck } from './controllers/resumeController';

export interface AppOptions {
  jsonLimit?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  verifyToken?: (token: string) => Promise<boolean>;
}

let cachedServerSupabase: { url: string; key: string; client: SupabaseClient } | null = null;

function getServerSupabaseClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !key || url.includes('your-project-id') || key.includes('your-supabase-anon-key')) {
    return null;
  }
  if (cachedServerSupabase && cachedServerSupabase.url === url && cachedServerSupabase.key === key) {
    return cachedServerSupabase.client;
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedServerSupabase = { url, key, client };
  return client;
}

/**
 * Resolves the authenticated Supabase user ID from an access token.
 */
export async function getSupabaseUserIdFromToken(token: string): Promise<string | null> {
  const client = getServerSupabaseClient();
  if (!client || !token) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    return !error && data?.user?.id ? data.user.id : null;
  } catch {
    return null;
  }
}

/**
 * Verifies a Supabase access token against Supabase Auth without mutating session state.
 */
export async function verifySupabaseToken(token: string): Promise<boolean> {
  const userId = await getSupabaseUserIdFromToken(token);
  return Boolean(userId);
}

function createIpRateLimiter(maxRequests: number, windowMs: number): express.RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      if (hits.size > 1000) {
        for (const [k, v] of hits) {
          if (now >= v.resetAt) hits.delete(k);
        }
      }
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        error: 'Too many resume parsing requests. Please wait a minute and try again.',
      });
    }

    return next();
  };
}

function createAuthMiddleware(verifyToken: (token: string) => Promise<boolean>): express.RequestHandler {
  return async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const match = typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(.+)$/i) : null;
    const token = match?.[1]?.trim() || '';

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in to parse resumes.',
      });
    }

    const isValid = await verifyToken(token).catch(() => false);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: invalid or expired session token.',
      });
    }

    return next();
  };
}

/**
 * Creates and configures the Express application with API routes and middleware.
 * Decoupled from HTTP listener to enable isolated unit and integration testing.
 */
export function createApp(options?: AppOptions): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  const limit = options?.jsonLimit || '15mb';
  const rateLimitMiddleware = createIpRateLimiter(
    options?.rateLimitMax ?? 20,
    options?.rateLimitWindowMs ?? 60_000
  );
  const authMiddleware = createAuthMiddleware(options?.verifyToken ?? verifySupabaseToken);

  // Enforce HTTPS redirect & HSTS in production when behind a TLS-terminating proxy
  app.use((req, res, next) => {
    const isProd = process.env.NODE_ENV === 'production';
    const host = (req.headers.host || '').toLowerCase();
    const isLocalHost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const forwardedProto = req.headers['x-forwarded-proto'];

    if (isProd && !isLocalHost) {
      res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
      if (forwardedProto === 'http') {
        return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      }
    }
    next();
  });

  app.use(express.json({ limit }));

  // Payload validation middleware for resume parsing endpoints
  const validateResumeParsePayload: express.RequestHandler = (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: expected a JSON object.',
      });
    }
    const candidateFields = [
      body.fileBase64,
      body.fileData,
      body.base64Data,
      body.fileText,
      body.fileContent,
      body.text,
      body.rawText,
    ];
    const hasStringContent = candidateFields.some(
      (v) => typeof v === 'string' && v.trim().length > 0
    );
    if (!hasStringContent) {
      return res.status(400).json({
        success: false,
        error: 'Missing resume content: provide fileBase64, fileData, fileText, or fileContent.',
      });
    }
    if (body.fileName !== undefined && (typeof body.fileName !== 'string' || body.fileName.length > 260)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid fileName field.',
      });
    }
    return next();
  };

  // Enforce inline document headers (never Content-Disposition: attachment) on all API & file routes
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (
      req.path.startsWith('/api/files') ||
      req.path.startsWith('/api/documents') ||
      /\.(pdf|docx?|png|jpe?g|webp)$/i.test(req.path)
    ) {
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    }
    next();
  });

  // Payload validation middleware for ATS Resume Check endpoint
  const validateAtsCheckPayload: express.RequestHandler = (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: expected a JSON object.',
      });
    }
    const hasFileOrText = [
      body.fileBase64,
      body.fileData,
      body.base64Data,
      body.fileUrl,
      body.fileText,
      body.fileContent,
      body.resumeText,
    ].some((v) => typeof v === 'string' && v.trim().length > 0);
    const hasProfile = Boolean(body.profile && typeof body.profile === 'object' && !Array.isArray(body.profile));
    if (!hasFileOrText && !hasProfile) {
      return res.status(400).json({
        success: false,
        error: 'Missing resume source: provide an uploaded resume file or saved profile data.',
      });
    }
    return next();
  };

  // API Routes
  app.get('/api/health', handleHealthCheck);
  app.post('/api/parse-resume', rateLimitMiddleware, authMiddleware, validateResumeParsePayload, handleResumeParsing);
  app.post('/api/extract-resume', rateLimitMiddleware, authMiddleware, validateResumeParsePayload, handleResumeParsing);
  app.post('/api/ats-check', rateLimitMiddleware, authMiddleware, validateAtsCheckPayload, handleAtsResumeCheck);

  // Strict owner-only profile update endpoint (enforces authUser.id === :userId + payload validation)
  app.put('/api/profile/:userId', rateLimitMiddleware, async (req, res) => {
    const targetUserId = (req.params.userId || '').trim();
    if (!targetUserId || targetUserId.length > 128) {
      return res.status(400).json({
        success: false,
        error: 'Invalid userId parameter.',
      });
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid profile update payload: expected a JSON object.',
      });
    }

    const forbiddenKeys = ['role', 'isAdmin', 'is_admin', 'id', 'userId', 'user_id'];
    for (const key of forbiddenKeys) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        return res.status(400).json({
          success: false,
          error: `Field "${key}" cannot be modified via profile update.`,
        });
      }
    }

    const authHeader = req.headers.authorization;
    const match = typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(.+)$/i) : null;
    const token = match?.[1]?.trim() || '';
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to update a profile.',
      });
    }

    const authenticatedUserId = await getSupabaseUserIdFromToken(token);
    if (!authenticatedUserId) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: invalid or expired session token.',
      });
    }

    if (authenticatedUserId !== targetUserId) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: only the authenticated profile owner can update this profile.',
      });
    }

    return res.status(200).json({
      success: true,
      userId: authenticatedUserId,
    });
  });

  return app;
}
