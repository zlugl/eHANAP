/**
 * Lightweight client-side spam protection utilities:
 * 1. Hidden honeypot field check (rejects automated bot fills)
 * 2. Per-action submission cooldown throttling (prevents rapid automated/double submissions)
 * 3. Safe external URL normalization
 */

const cooldownMap = new Map<string, number>();

export function checkSubmissionCooldown(
  actionKey: string,
  cooldownMs: number
): { allowed: boolean; remainingSeconds: number } {
  const now = Date.now();
  let lastTs = cooldownMap.get(actionKey) || 0;

  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const stored = Number(window.sessionStorage.getItem(`ehanap_cd_${actionKey}`) || '0');
      if (stored > lastTs) lastTs = stored;
    }
  } catch {
    // ignore storage errors
  }

  const elapsed = now - lastTs;
  if (lastTs > 0 && elapsed < cooldownMs) {
    return {
      allowed: false,
      remainingSeconds: Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000)),
    };
  }
  return { allowed: true, remainingSeconds: 0 };
}

export function recordSubmissionTimestamp(actionKey: string): void {
  const now = Date.now();
  cooldownMap.set(actionKey, now);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(`ehanap_cd_${actionKey}`, String(now));
    }
  } catch {
    // ignore storage errors
  }
}

export function isHoneypotTriggered(value: string): boolean {
  return value.trim().length > 0;
}

export function normalizeExternalUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  return `https://${trimmed}`;
}
