/**
 * Deduplicates and standardizes municipal addresses for official PESO documents.
 * Example:
 *   "BAGUMBAYAN, ROXAS, ORIENTAL MINDORO, Roxas, Oriental Mindoro"
 *   -> "BAGUMBAYAN, ROXAS, ORIENTAL MINDORO"
 */
export function formatDeduplicatedAddress(raw?: string | null): string {
  if (!raw || !raw.trim()) return '';
  const segments = raw
    .split(',')
    .map((seg) => seg.trim().replace(/\s+/g, ' ').toUpperCase())
    .filter(Boolean);

  const unique: string[] = [];
  for (const seg of segments) {
    const alreadyPresent = unique.some(
      (existing) => existing === seg || existing.includes(seg)
    );
    if (!alreadyPresent) {
      unique.push(seg);
    }
  }
  return unique.join(', ');
}

export function formatReadableDate(input?: string | Date | null): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatReadableDateTime(input?: string | Date | null): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return String(input);
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} • ${timePart}`;
}
