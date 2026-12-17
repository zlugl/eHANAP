import {
  EmployerDocumentCategory,
  EmployerProfile,
  EmployerStatus,
  EmployerType,
  EmployerVerificationDocument,
} from '../types';

export type EffectiveVerificationStatus =
  | 'unverified'
  | 'pending'
  | 'verified'
  | 'renewal_pending'
  | 'expired'
  | 'rejected';

export type VerificationUrgency = 'none' | 'expiring_soon' | 'urgent' | 'expired';

export interface EmployerVerificationState {
  employerType: EmployerType;
  isGovernmentExempt: boolean;
  rawStatus: EmployerStatus;
  effectiveStatus: EffectiveVerificationStatus;
  urgency: VerificationUrgency;
  daysRemaining: number | null;
  verifiedAt: string | null;
  expiresAt: string | null;
  renewalSubmittedAt: string | null;
  annualPermitsUpdatedAt: string | null;
  /** True when vacancies from this employer may be shown on public feeds & Job Seeker search */
  isVisibleToSeekers: boolean;
  /** True when the employer may create/publish new public job vacancies */
  canPostNewJobs: boolean;
  /** True when private employer verification has lapsed (soft-paused, data preserved) */
  isExpiredSoftPaused: boolean;
  /** True when private employer should see renewal countdown or expired CTA */
  needsAnnualRenewal: boolean;
  permanentDocs: EmployerVerificationDocument[];
  annualDocs: EmployerVerificationDocument[];
  pendingRenewalDocs: EmployerVerificationDocument[];
  supersededDocs: EmployerVerificationDocument[];
}

const MS_PER_DAY = 86_400_000;

export const PERMANENT_REQUIREMENT_IDS = new Set([
  'dti_sec',
  'letter_of_intent',
]);

export const ANNUAL_REQUIREMENT_IDS = new Set([
  'mayors_permit',
  'sanitary_permit',
]);

export function classifyEmployerDocument(
  doc: Partial<EmployerVerificationDocument>
): EmployerDocumentCategory {
  if (doc.docCategory === 'permanent' || doc.docCategory === 'annual') {
    return doc.docCategory;
  }
  const reqId = (doc.requirementId || '').toLowerCase();
  if (PERMANENT_REQUIREMENT_IDS.has(reqId)) return 'permanent';
  if (ANNUAL_REQUIREMENT_IDS.has(reqId)) return 'annual';

  const text = `${doc.requirementTitle || ''} ${doc.fileName || ''}`.toLowerCase();
  if (/dti|sec\b|cda|letter\s*of\s*intent|\bloi\b/.test(text)) {
    return 'permanent';
  }
  if (/mayor|business\s*permit|sanitary|health\s*clearance|rhu|mho/.test(text)) {
    return 'annual';
  }
  return 'permanent';
}

export function computeDefaultExpiryIso(fromDate?: Date | string | null): string {
  const base = fromDate ? new Date(fromDate) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(validBase.getTime());
  next.setFullYear(next.getFullYear() + 1);
  return next.toISOString();
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function normalizeDateInputToIso(dateInput?: string | null, fallbackFrom?: Date): string {
  if (dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const [y, m, d] = dateInput.trim().split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }
  return computeDefaultExpiryIso(fallbackFrom);
}

/**
 * Single source of truth for computing an employer's effective verification status,
 * rolling 1-year countdown, government exemption, and seeker/posting visibility.
 */
export function evaluateEmployerVerification(
  employer?: Partial<EmployerProfile> | null,
  nowInput?: Date
): EmployerVerificationState {
  const now = nowInput || new Date();
  const rawStatus: EmployerStatus = employer?.status || 'unverified';
  const employerType: EmployerType =
    employer?.employerType === 'government' ? 'government' : 'private';
  const isGovernmentExempt =
    employerType === 'government' || Boolean(employer?.isRenewalExempt);

  const verifiedAt = employer?.verifiedAt || null;
  const expiresAt = employer?.verificationExpiresAt || null;
  const renewalSubmittedAt = employer?.renewalSubmittedAt || null;
  const annualPermitsUpdatedAt = employer?.annualPermitsUpdatedAt || null;

  const allDocs = Array.isArray(employer?.documents) ? employer.documents : [];
  const activeDocs = allDocs.filter((d) => d.reviewStatus !== 'superseded');
  const supersededDocs = allDocs.filter((d) => d.reviewStatus === 'superseded');
  const permanentDocs = activeDocs.filter((d) => classifyEmployerDocument(d) === 'permanent');
  const annualDocs = activeDocs.filter((d) => classifyEmployerDocument(d) === 'annual');
  const pendingRenewalDocs = annualDocs.filter((d) => d.reviewStatus === 'pending_review');

  let daysRemaining: number | null = null;
  if (!isGovernmentExempt && expiresAt) {
    const expMs = new Date(expiresAt).getTime();
    if (!Number.isNaN(expMs)) {
      daysRemaining = Math.ceil((expMs - now.getTime()) / MS_PER_DAY);
    }
  }

  let effectiveStatus: EffectiveVerificationStatus;
  if (rawStatus === 'rejected' || rawStatus === 'suspended') {
    effectiveStatus = 'rejected';
  } else if (rawStatus === 'expired') {
    effectiveStatus = isGovernmentExempt ? 'verified' : 'expired';
  } else if (rawStatus === 'verified') {
    if (!isGovernmentExempt && daysRemaining !== null && daysRemaining <= 0) {
      effectiveStatus = 'expired';
    } else {
      effectiveStatus = 'verified';
    }
  } else if (rawStatus === 'renewal_pending') {
    if (!isGovernmentExempt && daysRemaining !== null && daysRemaining <= 0) {
      effectiveStatus = 'expired';
    } else {
      effectiveStatus = 'renewal_pending';
    }
  } else if (
    rawStatus === 'pending' ||
    rawStatus === 'pending_verification' ||
    rawStatus === 'for_compliance'
  ) {
    effectiveStatus = 'pending';
  } else {
    effectiveStatus = 'unverified';
  }

  let urgency: VerificationUrgency = 'none';
  if (!isGovernmentExempt) {
    if (effectiveStatus === 'expired' || (daysRemaining !== null && daysRemaining <= 0)) {
      urgency = 'expired';
    } else if (
      (effectiveStatus === 'verified' || effectiveStatus === 'renewal_pending') &&
      daysRemaining !== null
    ) {
      if (daysRemaining <= 7) urgency = 'urgent';
      else if (daysRemaining <= 30) urgency = 'expiring_soon';
    }
  }

  // Keep employers visible while 'renewal_pending' ONLY IF verification_expires_at is still in the future
  const isVisibleToSeekers =
    effectiveStatus === 'verified' ||
    (effectiveStatus === 'renewal_pending' &&
      (isGovernmentExempt || (daysRemaining !== null && daysRemaining > 0)));

  const canPostNewJobs = isVisibleToSeekers;
  const isExpiredSoftPaused = effectiveStatus === 'expired';
  const needsAnnualRenewal =
    !isGovernmentExempt &&
    (urgency === 'expiring_soon' || urgency === 'urgent' || urgency === 'expired');

  return {
    employerType,
    isGovernmentExempt,
    rawStatus,
    effectiveStatus,
    urgency,
    daysRemaining,
    verifiedAt,
    expiresAt,
    renewalSubmittedAt,
    annualPermitsUpdatedAt,
    isVisibleToSeekers,
    canPostNewJobs,
    isExpiredSoftPaused,
    needsAnnualRenewal,
    permanentDocs,
    annualDocs,
    pendingRenewalDocs,
    supersededDocs,
  };
}
