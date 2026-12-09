/**
 * Resolves the optional external API base URL for environments where the Express API
 * is hosted separately from the static frontend (via VITE_API_BASE_URL).
 */
export function getApiBaseUrl(overrideBase?: string): string {
  const envBase =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_BASE_URL) ||
    (typeof process !== 'undefined' && process.env?.VITE_API_BASE_URL) ||
    '';

  const raw = String(overrideBase !== undefined ? overrideBase : envBase).trim();
  if (!raw) return '';

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * Resolves a relative API path (e.g. `/api/ats-check`) against VITE_API_BASE_URL if set,
 * otherwise returning the same-origin path.
 */
export function resolveApiUrl(path: string, overrideBase?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl(overrideBase);
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
