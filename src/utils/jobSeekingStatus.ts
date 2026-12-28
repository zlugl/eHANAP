export type CanonicalJobSeekingStatus =
  | 'actively_looking'
  | 'passively_looking'
  | 'not_looking';

export interface JobSeekingStatusDisplay {
  value: CanonicalJobSeekingStatus | null;
  label: string;
  subtitle: string;
  badgeClass: string;
  dotClass: string;
}

export function getJobSeekingStatusDisplay(
  rawStatus?: string | null
): JobSeekingStatusDisplay {
  const normalized = String(rawStatus || '').trim().toLowerCase();

  if (normalized === 'actively_looking') {
    return {
      value: 'actively_looking',
      label: 'Actively Looking',
      subtitle: 'Open to job invitations',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
      dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    };
  }

  if (normalized === 'passively_looking' || normalized === 'open_to_offers') {
    return {
      value: 'passively_looking',
      label: 'Passively Looking',
      subtitle: 'Open if matched',
      badgeClass:
        'bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30',
      dotClass: 'bg-[#0B5FFF] dark:bg-blue-400',
    };
  }

  if (normalized === 'not_looking') {
    return {
      value: 'not_looking',
      label: 'Not Looking',
      subtitle: 'Invitations paused',
      badgeClass:
        'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/15',
      dotClass: 'bg-slate-400 dark:bg-slate-500',
    };
  }

  return {
    value: null,
    label: 'Status not set',
    subtitle: 'Set your availability',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/15',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  };
}
