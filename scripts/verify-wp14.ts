import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from '../server/app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passed = 0;
let total = 0;

function assert(condition: boolean, label: string, detail?: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    console.error(`[FAIL] ${label}${detail ? `: ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

function sendRawHttpGet(
  port: number,
  requestPath: string,
  headers: Record<string, string>
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: requestPath,
        method: 'GET',
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  console.log('--- eHANAP WP-14: Server Security Hardening & Dead Route Removal ---');

  const validToken = 'wp14-valid-token';
  const app = createApp({
    verifyToken: async (token) => token === validToken,
    rateLimitMax: 100,
    rateLimitWindowMs: 60_000,
  });

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const originalFetch = globalThis.fetch;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalViteSupabaseUrl = process.env.VITE_SUPABASE_URL;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalPublicOrigin = process.env.PUBLIC_APP_ORIGIN;

  try {
    // 1. Remote fileUrl hardening in POST /api/ats-check
    const supabaseOrigin = 'https://mockproj.supabase.co';
    process.env.SUPABASE_URL = supabaseOrigin;

    let remoteFetchCalls: Array<{ url: string; init?: RequestInit }> = [];
    let mockFetchMode: 'ok-text' | 'redirect-error' | 'oversized-header' | 'oversized-stream' = 'ok-text';
    let streamCancelled = false;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const targetUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (targetUrl.startsWith(baseUrl)) {
        return originalFetch(input as any, init);
      }
      remoteFetchCalls.push({ url: targetUrl, init });

      if (mockFetchMode === 'redirect-error') {
        throw new TypeError('Failed to fetch: redirect mode is error');
      }

      if (mockFetchMode === 'oversized-header') {
        return new Response('small-body-ignored', {
          status: 200,
          headers: {
            'content-type': 'text/plain',
            'content-length': String(10 * 1024 * 1024 + 1),
          },
        });
      }

      if (mockFetchMode === 'oversized-stream') {
        let pushed = 0;
        const chunk = new Uint8Array(2 * 1024 * 1024);
        const stream = new ReadableStream<Uint8Array>({
          pull(controller) {
            if (pushed >= 10) {
              controller.close();
              return;
            }
            pushed += 1;
            controller.enqueue(chunk);
          },
          cancel() {
            streamCancelled = true;
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { 'content-type': 'text/plain' },
        });
      }

      return new Response(
        'Juan Dela Cruz\nRoxas, Oriental Mindoro\nBS Information Technology\nSkills: React, TypeScript, SQL\nExperience: 2 years Web Developer',
        {
          status: 200,
          headers: { 'content-type': 'text/plain' },
        }
      );
    }) as typeof fetch;

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${validToken}`,
    };

    // 1a. Non-/storage/v1/object/ path on same Supabase host is rejected before fetch
    remoteFetchCalls = [];
    const nonStorageResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: `${supabaseOrigin}/rest/v1/users?select=*` }),
    });
    assert(
      nonStorageResp.status === 400 && remoteFetchCalls.length === 0,
      'ATS check rejects non-/storage/v1/object/ path on Supabase host without calling fetch'
    );

    // 1b. Path traversal /storage/v1/object/../../rest/v1/users is normalized and rejected
    remoteFetchCalls = [];
    const traversalResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: `${supabaseOrigin}/storage/v1/object/../../rest/v1/users` }),
    });
    assert(
      traversalResp.status === 400 && remoteFetchCalls.length === 0,
      'ATS check rejects normalized path traversal out of /storage/v1/object/ without calling fetch'
    );

    // 1c. Untrusted external host with /storage/v1/object/ path is rejected
    remoteFetchCalls = [];
    const evilHostResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: 'https://evil.example.com/storage/v1/object/public/resumes/a.txt' }),
    });
    assert(
      evilHostResp.status === 400 && remoteFetchCalls.length === 0,
      'ATS check rejects untrusted host even with /storage/v1/object/ path'
    );

    // 1d. Valid Supabase Storage URL fetches with redirect: 'error' + AbortSignal timeout and succeeds
    remoteFetchCalls = [];
    mockFetchMode = 'ok-text';
    const validStorageUrl = `${supabaseOrigin}/storage/v1/object/public/resumes/juan.txt`;
    const validResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: validStorageUrl, fileName: 'juan.txt' }),
    });
    const validBody = await validResp.json();
    assert(
      validResp.status === 200 && validBody.success === true,
      'ATS check processes valid Supabase Storage fileUrl (200)'
    );
    assert(
      remoteFetchCalls.length === 1 &&
        remoteFetchCalls[0].url === validStorageUrl &&
        remoteFetchCalls[0].init?.redirect === 'error' &&
        remoteFetchCalls[0].init?.signal instanceof AbortSignal,
      'ATS remote fetch uses redirect: "error" and AbortSignal timeout'
    );

    // 1e. Redirect rejection fails closed (400)
    mockFetchMode = 'redirect-error';
    const redirectErrResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: validStorageUrl, fileName: 'juan.txt' }),
    });
    assert(
      redirectErrResp.status === 400,
      'ATS check fails closed (400) when remote fetch rejects on redirect'
    );

    // 1f. Content-Length > 10 MB fails closed (400)
    mockFetchMode = 'oversized-header';
    const oversizedHeaderResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: validStorageUrl, fileName: 'juan.txt' }),
    });
    assert(
      oversizedHeaderResp.status === 400,
      'ATS check rejects > 10 MB Content-Length response (400)'
    );

    // 1g. Streamed body > 10 MB without Content-Length cancels stream and fails closed (400)
    mockFetchMode = 'oversized-stream';
    streamCancelled = false;
    const oversizedStreamResp = await originalFetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ fileUrl: validStorageUrl, fileName: 'juan.txt' }),
    });
    assert(
      oversizedStreamResp.status === 400 && streamCancelled,
      'ATS check aborts and rejects > 10 MB streamed body without Content-Length (400)'
    );

    // 2. Open Host redirect hardening
    process.env.NODE_ENV = 'production';
    delete process.env.PUBLIC_APP_ORIGIN;

    const noAllowlistRes = await sendRawHttpGet(port, '/api/health', {
      Host: 'evil.example.com',
      'x-forwarded-proto': 'http',
    });
    assert(
      noAllowlistRes.statusCode === 200 && !noAllowlistRes.headers.location,
      'Production HTTP request without PUBLIC_APP_ORIGIN does not redirect to forged Host header'
    );
    assert(
      Boolean(noAllowlistRes.headers['strict-transport-security']),
      'Production response still sets Strict-Transport-Security header'
    );

    process.env.PUBLIC_APP_ORIGIN = 'https://ehanap.roxas.gov.ph/';
    const allowlistRes = await sendRawHttpGet(port, '/api/health?check=1', {
      Host: 'evil.example.com',
      'x-forwarded-proto': 'http',
    });
    assert(
      allowlistRes.statusCode === 301 &&
        allowlistRes.headers.location === 'https://ehanap.roxas.gov.ph/api/health?check=1',
      'Production HTTP request with PUBLIC_APP_ORIGIN redirects 301 to allowlisted origin (ignoring forged Host)'
    );

    const protocolRelativeRes = await sendRawHttpGet(port, '//evil.example.com/phish', {
      Host: 'evil.example.com',
      'x-forwarded-proto': 'http',
    });
    assert(
      protocolRelativeRes.statusCode === 301 &&
        protocolRelativeRes.headers.location === 'https://ehanap.roxas.gov.ph/',
      'Protocol-relative request path (//evil.example.com) is sanitized to / on allowlisted redirect'
    );

    process.env.PUBLIC_APP_ORIGIN = 'http://insecure.example.com';
    const nonHttpsOriginRes = await sendRawHttpGet(port, '/api/health', {
      Host: 'evil.example.com',
      'x-forwarded-proto': 'http',
    });
    assert(
      nonHttpsOriginRes.statusCode === 200 && !nonHttpsOriginRes.headers.location,
      'Non-HTTPS PUBLIC_APP_ORIGIN is ignored and does not trigger redirect'
    );

    // 3. Dead no-op PUT /api/profile/:userId route removed
    process.env.NODE_ENV = 'test';
    delete process.env.PUBLIC_APP_ORIGIN;
    const deadRouteRes = await originalFetch(`${baseUrl}/api/profile/user-123`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ firstName: 'Test' }),
    });
    assert(deadRouteRes.status === 404, 'Dead route PUT /api/profile/:userId returns 404');

    const appSource = fs.readFileSync(path.join(rootDir, 'server/app.ts'), 'utf-8');
    assert(!appSource.includes('/api/profile/:userId'), 'server/app.ts no longer defines /api/profile/:userId');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;
    if (originalViteSupabaseUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = originalViteSupabaseUrl;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalPublicOrigin === undefined) delete process.env.PUBLIC_APP_ORIGIN;
    else process.env.PUBLIC_APP_ORIGIN = originalPublicOrigin;

    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\n--- WP-14 Verification Summary: ${passed}/${total} tests passed ---`);
  if (passed !== total) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('[CRITICAL] WP-14 verification error:', err);
  process.exit(1);
});
