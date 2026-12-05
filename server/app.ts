import express from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { handleHealthCheck, handleResumeParsing } from './controllers/resumeController';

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
  const limit = options?.jsonLimit || '15mb';
  const rateLimitMiddleware = createIpRateLimiter(
    options?.rateLimitMax ?? 20,
    options?.rateLimitWindowMs ?? 60_000
  );
  const authMiddleware = createAuthMiddleware(options?.verifyToken ?? verifySupabaseToken);

  app.use(express.json({ limit }));

  // Enforce inline document headers (never Content-Disposition: attachment) on all API & file routes
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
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

  // API Routes
  app.get('/api/health', handleHealthCheck);
  app.post('/api/parse-resume', rateLimitMiddleware, authMiddleware, handleResumeParsing);
  app.post('/api/extract-resume', rateLimitMiddleware, authMiddleware, handleResumeParsing);

  // Strict owner-only profile update endpoint (enforces authUser.id === :userId)
  app.put('/api/profile/:userId', rateLimitMiddleware, async (req, res) => {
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

    if (authenticatedUserId !== req.params.userId) {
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
