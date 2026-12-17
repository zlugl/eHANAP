import React from 'react';
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Building2,
} from 'lucide-react';
import { EmployerProfile } from '../../types';
import { useEmployerVerification } from '../../hooks/useEmployerVerification';
import { formatShortDate } from '../../utils/verificationExpiry';

interface EmployerVerificationBannerProps {
  employer: EmployerProfile;
  onOpenRenewal: () => void;
}

export const EmployerVerificationBanner: React.FC<EmployerVerificationBannerProps> = ({
  employer,
  onOpenRenewal,
}) => {
  const verification = useEmployerVerification(employer);

  // 1. Government Agency — Annual Renewal Exempt
  if (verification.isGovernmentExempt && verification.effectiveStatus === 'verified') {
    return (
      <div
        role="status"
        className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Government Agency — Annual Renewal Exempt
              </span>
            </div>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
              PESO-verified public agency. Your account is exempt from annual private business permit renewals.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Expired (0 or fewer days remaining) — Soft-Pause Banner
  if (verification.isExpiredSoftPaused) {
    return (
      <div
        role="alert"
        className="p-4 sm:p-5 rounded-2xl border-2 border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <ShieldOff className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-rose-950 dark:text-rose-100">
              Annual Business Verification Expired
              {verification.expiresAt ? ` (${formatShortDate(verification.expiresAt)})` : ''}
            </p>
            <p className="text-xs text-rose-900/90 dark:text-rose-200 leading-relaxed">
              New public job postings are paused and current public listings are temporarily hidden until your annual renewal is approved by PESO Roxas. Existing applicants in progress can still be managed normally in your tracker.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRenewal}
          className="btn btn--primary min-h-[44px] px-4 py-2.5 text-xs font-bold shrink-0 w-full sm:w-auto"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Renew Verification</span>
        </button>
      </div>
    );
  }

  // 3. Renewal Pending while still valid
  if (verification.effectiveStatus === 'renewal_pending') {
    return (
      <div
        role="status"
        className="p-4 rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0068FF] text-white flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-[var(--color-ink)]">
              Annual Renewal Under PESO Review
              {verification.daysRemaining !== null
                ? ` · ${verification.daysRemaining} ${verification.daysRemaining === 1 ? 'day' : 'days'} remaining on current validity`
                : ''}
            </p>
            <p className="text-xs text-[var(--color-muted)] mt-0.5">
              Your updated Mayor&apos;s Permit and Sanitary Clearance have been submitted. Your public job listings remain live while PESO Roxas completes your renewal review.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 4. Urgent (1 to 7 days remaining)
  if (verification.urgency === 'urgent' && verification.daysRemaining !== null) {
    return (
      <div
        role="alert"
        className="p-4 sm:p-5 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-rose-950 dark:text-rose-100">
              Urgent: Annual verification expires in {verification.daysRemaining}{' '}
              {verification.daysRemaining === 1 ? 'day' : 'days'} ({formatShortDate(verification.expiresAt)})
            </p>
            <p className="text-xs text-rose-900/90 dark:text-rose-200 leading-relaxed">
              Upload your updated Mayor&apos;s Permit and Sanitary Clearance now to prevent your public job postings from being paused.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRenewal}
          className="btn btn--primary min-h-[44px] px-4 py-2.5 text-xs font-bold shrink-0 w-full sm:w-auto"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Renew Verification</span>
        </button>
      </div>
    );
  }

  // 5. Expiring Soon (8 to 30 days remaining)
  if (verification.urgency === 'expiring_soon' && verification.daysRemaining !== null) {
    return (
      <div
        role="status"
        className="p-4 sm:p-5 rounded-2xl border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100">
              Your annual business verification expires in {verification.daysRemaining} days
              {verification.expiresAt ? ` (${formatShortDate(verification.expiresAt)})` : ''}.
            </p>
            <p className="text-xs text-amber-900/90 dark:text-amber-200 leading-relaxed">
              Upload updated Mayor&apos;s Permit and Sanitary Clearance for fast-track renewal. Your DTI/SEC and Letter of Intent remain on file.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRenewal}
          className="btn btn--primary min-h-[44px] px-4 py-2.5 text-xs font-bold shrink-0 w-full sm:w-auto"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Renew Verification</span>
        </button>
      </div>
    );
  }

  return null;
};
