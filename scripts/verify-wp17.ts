import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import vercelApp from '../api/index';
import { consumePendingOAuthLoginToast } from '../src/context/AuthContext';
import { getApiBaseUrl, resolveApiUrl } from '../src/utils/apiBase';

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

async function run() {
  console.log('--- eHANAP WP-17: Login Toast Hydration Polish & Vercel API Parity ---');

  // 1. Login toast hydration guard (Finding #13)
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const originalWindow = (globalThis as any).window;
  const sessionStore = new Map<string, string>();
  const mockSessionStorage = {
    getItem: (key: string) => (sessionStore.has(key) ? sessionStore.get(key)! : null),
    setItem: (key: string, value: string) => {
      sessionStore.set(key, String(value));
    },
    removeItem: (key: string) => {
      sessionStore.delete(key);
    },
  };

  try {
    (globalThis as any).window = {
      ...(hadWindow && typeof originalWindow === 'object' ? originalWindow : {}),
      sessionStorage: mockSessionStorage,
    };

    assert(
      consumePendingOAuthLoginToast() === false,
      'consumePendingOAuthLoginToast returns false when no OAuth login flag is set (reload hydration)'
    );

    sessionStore.set('ehanap_oauth_login_pending', '1');
    assert(
      consumePendingOAuthLoginToast() === true,
      'consumePendingOAuthLoginToast returns true once when OAuth redirect flag is set'
    );
    assert(
      consumePendingOAuthLoginToast() === false,
      'consumePendingOAuthLoginToast clears flag after first read so subsequent reloads stay silent'
    );
  } finally {
    if (hadWindow) {
      (globalThis as any).window = originalWindow;
    } else {
      delete (globalThis as any).window;
    }
  }

  const appSource = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf-8');
  const authContextSource = fs.readFileSync(path.join(rootDir, 'src/context/AuthContext.tsx'), 'utf-8');

  assert(
    appSource.includes('consumePendingOAuthLoginToast') &&
      /if\s*\(\s*!prevId\s*&&\s*nextId\s*&&\s*currentUser\s*\)\s*\{[\s\S]*?if\s*\(\s*consumePendingOAuthLoginToast\(\)\s*\)\s*\{[\s\S]*?showLoginSuccessToast\(\)/.test(
        appSource
      ),
    'src/App.tsx gates showLoginSuccessToast() inside session hydration effect behind consumePendingOAuthLoginToast()'
  );
  assert(
    /onSuccessRole=\{\([^)]*\)\s*=>\s*\{[\s\S]{0,120}showLoginSuccessToast\(\)/.test(appSource),
    'src/App.tsx invokes showLoginSuccessToast() inside AuthModal onSuccessRole callback'
  );
  assert(
    /onRoleSelected=\{\([^)]*\)\s*=>\s*\{[\s\S]{0,120}showLoginSuccessToast\(\)/.test(appSource),
    'src/App.tsx invokes showLoginSuccessToast() inside GoogleRolePromptModal onRoleSelected callback'
  );
  assert(
    authContextSource.includes("const OAUTH_LOGIN_PENDING_SESSION_KEY = 'ehanap_oauth_login_pending'") &&
      /if\s*\(\s*res\.data\?\.url[\s\S]{0,120}setPendingOAuthLoginToast\(true\)/.test(authContextSource),
    'src/context/AuthContext.tsx sets OAUTH_LOGIN_PENDING_SESSION_KEY before OAuth redirect'
  );
  assert(
    /completeGoogleRoleSelection[\s\S]{0,800}setPendingOAuthLoginToast\(false\)/.test(authContextSource) &&
      /cancelGoogleRoleSelection[\s\S]{0,200}setPendingOAuthLoginToast\(false\)/.test(authContextSource) &&
      /logout\s*=\s*useCallback\(\(\)\s*=>\s*\{[\s\S]{0,200}setPendingOAuthLoginToast\(false\)/.test(
        authContextSource
      ),
    'src/context/AuthContext.tsx clears OAUTH_LOGIN_PENDING_SESSION_KEY on role completion, cancel, and logout'
  );

  // 2. Client VITE_API_BASE_URL resolver (Finding #14)
  const originalApiBaseEnv = process.env.VITE_API_BASE_URL;
  try {
    delete process.env.VITE_API_BASE_URL;
    assert(
      getApiBaseUrl() === '' && resolveApiUrl('/api/ats-check') === '/api/ats-check',
      'resolveApiUrl defaults to same-origin relative path when VITE_API_BASE_URL is unset'
    );
    assert(
      resolveApiUrl('/api/parse-resume', 'https://api.ehanap.gov.ph/') ===
        'https://api.ehanap.gov.ph/api/parse-resume',
      'resolveApiUrl strips trailing slashes from explicit API base URL'
    );
    process.env.VITE_API_BASE_URL = 'https://backend.ehanap.ph///';
    assert(
      resolveApiUrl('/api/ats-check') === 'https://backend.ehanap.ph/api/ats-check',
      'resolveApiUrl honors process.env.VITE_API_BASE_URL'
    );
    assert(
      resolveApiUrl('/api/ats-check', 'javascript:alert(1)') === '/api/ats-check',
      'resolveApiUrl rejects non-HTTP(S) schemes and falls back to relative path'
    );
  } finally {
    if (originalApiBaseEnv === undefined) {
      delete process.env.VITE_API_BASE_URL;
    } else {
      process.env.VITE_API_BASE_URL = originalApiBaseEnv;
    }
  }

  const resumeParserSource = fs.readFileSync(path.join(rootDir, 'src/utils/resumeParser.ts'), 'utf-8');
  const atsModalSource = fs.readFileSync(path.join(rootDir, 'src/components/AtsResumeModal.tsx'), 'utf-8');
  assert(
    resumeParserSource.includes("resolveApiUrl('/api/parse-resume')"),
    'src/utils/resumeParser.ts routes /api/parse-resume through resolveApiUrl'
  );
  assert(
    atsModalSource.includes("resolveApiUrl('/api/ats-check')"),
    'src/components/AtsResumeModal.tsx routes /api/ats-check through resolveApiUrl'
  );

  // 3. Vercel serverless entry & config parity (Finding #14)
  const server = await new Promise<http.Server>((resolve) => {
    const s = http.createServer(vercelApp);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthBody = (await healthRes.json()) as { status?: string };
    assert(
      healthRes.status === 200 && healthBody.status === 'ok',
      'api/index.ts serves GET /api/health -> 200 { status: "ok" }'
    );

    const parseUnauthRes = await fetch(`${baseUrl}/api/parse-resume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileText: 'test' }),
    });
    assert(
      parseUnauthRes.status === 401,
      'api/index.ts serves POST /api/parse-resume auth middleware (401 unauthenticated)'
    );

    const atsUnauthRes = await fetch(`${baseUrl}/api/ats-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeText: 'test' }),
    });
    assert(
      atsUnauthRes.status === 401,
      'api/index.ts serves POST /api/ats-check auth middleware (401 unauthenticated)'
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf-8')) as {
    rewrites?: Array<{ source?: string; destination?: string }>;
  };
  const rewrites = vercelConfig.rewrites || [];
  const apiRewriteIdx = rewrites.findIndex(
    (r) => r.source === '/api/(.*)' && r.destination === '/api'
  );
  const spaRewriteIdx = rewrites.findIndex((r) => r.destination === '/index.html');
  assert(
    apiRewriteIdx !== -1 && spaRewriteIdx !== -1 && apiRewriteIdx < spaRewriteIdx,
    'vercel.json rewrites /api/(.*) to /api before the SPA /index.html catch-all'
  );

  const readmeSource = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf-8');
  assert(
    readmeSource.includes('api/index.ts') &&
      readmeSource.includes('VITE_API_BASE_URL') &&
      readmeSource.includes('GEMINI_API_KEY'),
    'README.md documents api/index.ts serverless function, VITE_API_BASE_URL, and GEMINI_API_KEY'
  );

  console.log(`\nWP-17 Verification Summary: ${passed}/${total} tests passed.`);
  if (passed < total) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('[FAIL] WP-17 verification crashed:', err);
  process.exitCode = 1;
});
