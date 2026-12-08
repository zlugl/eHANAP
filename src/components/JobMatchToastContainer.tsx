import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext';
import {
  X,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Calendar,
  Info,
  Building2,
  MapPin,
} from 'lucide-react';

interface JobMatchToastContainerProps {
  onNavigate: (view: string, params?: any) => void;
}

const FADE_DURATION_MS = 180;
const SHORT_TOAST_DURATION_MS = 1500;
const ACTION_TOAST_DURATION_MS = 4000;

export const JobMatchToastContainer: React.FC<JobMatchToastContainerProps> = ({ onNavigate }) => {
  const { activeToast, dismissToast } = useToast();
  const [isVisible, setIsVisible] = useState(false);

  const autoTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const armListenerTimerRef = useRef<number | null>(null);
  const dismissedRef = useRef(false);

  const clearAllTimers = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (armListenerTimerRef.current !== null) {
      window.clearTimeout(armListenerTimerRef.current);
      armListenerTimerRef.current = null;
    }
  }, []);

  const triggerDismiss = useCallback(
    (immediate = false) => {
      if (dismissedRef.current) return;
      dismissedRef.current = true;
      clearAllTimers();

      if (immediate) {
        setIsVisible(false);
        dismissToast();
        return;
      }

      setIsVisible(false);
      fadeTimerRef.current = window.setTimeout(() => {
        fadeTimerRef.current = null;
        dismissToast();
      }, FADE_DURATION_MS);
    },
    [clearAllTimers, dismissToast]
  );

  const isSuppressedWelcome = Boolean(
    activeToast && (/welcome/i.test(activeToast.title) || /welcome/i.test(activeToast.message))
  );

  const hasAction = Boolean(
    activeToast && (activeToast.actionLabel || activeToast.jobId || activeToast.link)
  );

  useEffect(() => {
    if (!activeToast || isSuppressedWelcome) {
      dismissedRef.current = false;
      setIsVisible(false);
      clearAllTimers();
      return;
    }

    dismissedRef.current = false;
    const rafId = window.requestAnimationFrame(() => {
      setIsVisible(true);
    });

    // 1. Auto-dismiss with smooth fade-out (~1.5s for standard notices, 4s when actionable)
    const durationMs = hasAction ? ACTION_TOAST_DURATION_MS : SHORT_TOAST_DURATION_MS;
    const fadeStartDelay = Math.max(200, durationMs - FADE_DURATION_MS);
    autoTimerRef.current = window.setTimeout(() => {
      autoTimerRef.current = null;
      triggerDismiss(false);
    }, fadeStartDelay);

    // 2. Click anywhere to dismiss without blocking clicks underneath
    const handleGlobalPointerDown = () => {
      triggerDismiss(true);
    };

    let listenerAttached = false;
    armListenerTimerRef.current = window.setTimeout(() => {
      armListenerTimerRef.current = null;
      if (!dismissedRef.current) {
        document.addEventListener('pointerdown', handleGlobalPointerDown, {
          capture: true,
          passive: true,
        });
        listenerAttached = true;
      }
    }, 80);

    return () => {
      window.cancelAnimationFrame(rafId);
      clearAllTimers();
      if (listenerAttached) {
        document.removeEventListener('pointerdown', handleGlobalPointerDown, {
          capture: true,
        });
      }
    };
  }, [activeToast?.id, isSuppressedWelcome, hasAction, clearAllTimers, triggerDismiss]);

  if (!activeToast || isSuppressedWelcome) return null;

  const isSuccess =
    activeToast.type === 'success' ||
    /success|submitted|confirmed|dispatched|saved|hired/i.test(activeToast.title);
  const isErrorOrAlert =
    activeToast.type === 'error' ||
    activeToast.type === 'alert' ||
    activeToast.type === 'warning' ||
    /alert|warning|error|restricted|failed|attention|pending/i.test(activeToast.title);
  const isInterview =
    activeToast.type === 'action' ||
    /interview|schedule|meeting/i.test(activeToast.title) ||
    Boolean(activeToast.link && activeToast.link.includes('interview'));

  const handleAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetJobId = activeToast.jobId;
    const targetLink = activeToast.link;
    triggerDismiss(true);

    if (targetJobId) {
      onNavigate('job-detail', { jobId: targetJobId });
    } else if (targetLink) {
      if (targetLink.includes('interview')) onNavigate('seeker-interviews');
      else if (targetLink.includes('applicant')) onNavigate('employer-applicants');
      else if (targetLink.includes('verification')) onNavigate('admin-verifications');
      else if (targetLink.includes('application')) onNavigate('seeker-applications');
      else if (targetLink.includes('jobs')) onNavigate('jobs');
      else if (targetLink.includes('admin')) onNavigate('admin-dashboard');
      else onNavigate('seeker-dashboard');
    }
  };

  const getActionLabel = () => {
    if (activeToast.actionLabel) return activeToast.actionLabel;
    if (activeToast.jobId) return 'View Vacancy';
    if (activeToast.link) {
      if (activeToast.link.includes('interview')) return 'View Interview';
      if (activeToast.link.includes('applicant')) return 'View Applicants';
      if (activeToast.link.includes('verification')) return 'Review Verification';
      if (activeToast.link.includes('application')) return 'View Application';
      if (activeToast.link.includes('jobs')) return 'Browse Jobs';
      return 'Open';
    }
    return null;
  };

  const actionLabel = getActionLabel();

  const iconWrapperClass = isSuccess
    ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
    : isErrorOrAlert
    ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
    : isInterview
    ? 'bg-sky-50 dark:bg-sky-950/70 border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-400'
    : 'bg-[#F7F7F8] dark:bg-[#20232A] border-[#EAEAEA] dark:border-[#2A2D36] text-[#111111] dark:text-[#F3F4F6]';

  return (
    <div
      aria-live="polite"
      role="status"
      className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[65] pointer-events-none px-4 w-full max-w-md flex justify-center font-['Inter',sans-serif]"
    >
      <div
        className={`pointer-events-auto w-full max-w-md rounded-2xl bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] border border-[#EAEAEA] dark:border-[#2A2D36] shadow-lg shadow-black/10 dark:shadow-black/40 px-3.5 py-3 transition-all duration-[180ms] ease-out ${
          isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${iconWrapperClass}`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : isErrorOrAlert ? (
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            ) : isInterview ? (
              <Calendar className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4" aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            {activeToast.title && (
              <p className="text-xs sm:text-sm font-semibold tracking-tight text-[#111111] dark:text-[#F3F4F6] leading-snug">
                {activeToast.title}
              </p>
            )}
            {activeToast.message && (
              <p className="text-xs text-[#525866] dark:text-[#A1A7B5] mt-0.5 leading-relaxed">
                {activeToast.message}
              </p>
            )}

            {(activeToast.companyName || activeToast.municipality) && (
              <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px] text-[#525866] dark:text-[#A1A7B5]">
                {activeToast.companyName && (
                  <span className="inline-flex items-center gap-1 font-medium text-[#111111] dark:text-[#F3F4F6]">
                    <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{activeToast.companyName}</span>
                  </span>
                )}
                {activeToast.municipality && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{activeToast.municipality}</span>
                  </span>
                )}
              </div>
            )}

            {actionLabel && (
              <div className="mt-2">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleAction}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] dark:text-[#F3F4F6] hover:underline cursor-pointer"
                >
                  <span>{actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* 3. Explicit Close (×) Button */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              triggerDismiss(true);
            }}
            aria-label="Close notification"
            title="Close"
            className="w-7 h-7 rounded-xl text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111111] dark:hover:text-[#F3F4F6] hover:bg-[#F7F7F8] dark:hover:bg-[#20232A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
