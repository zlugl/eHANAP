import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

export interface LoginSuccessToastProps {
  isOpen: boolean;
  onDismiss: () => void;
  message?: string;
  durationMs?: number;
}

const FADE_DURATION_MS = 180;

export const LoginSuccessToast: React.FC<LoginSuccessToastProps> = ({
  isOpen,
  onDismiss,
  message = 'Successfully logged in!',
  durationMs = 1500,
}) => {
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
        onDismiss();
        return;
      }

      setIsVisible(false);
      fadeTimerRef.current = window.setTimeout(() => {
        fadeTimerRef.current = null;
        onDismiss();
      }, FADE_DURATION_MS);
    },
    [clearAllTimers, onDismiss]
  );

  useEffect(() => {
    if (!isOpen) {
      dismissedRef.current = false;
      setIsVisible(false);
      clearAllTimers();
      return;
    }

    dismissedRef.current = false;
    // Trigger smooth enter transition on next animation frame
    const rafId = window.requestAnimationFrame(() => {
      setIsVisible(true);
    });

    // 1. Auto-dismiss after 1.5 seconds (fade starts slightly before so total duration is ~1.5s)
    const fadeStartDelay = Math.max(200, durationMs - FADE_DURATION_MS);
    autoTimerRef.current = window.setTimeout(() => {
      autoTimerRef.current = null;
      triggerDismiss(false);
    }, fadeStartDelay);

    // 2. Click anywhere to dismiss without blocking or swallowing clicks underneath
    const handleGlobalPointerDown = () => {
      triggerDismiss(true);
    };

    let listenerAttached = false;
    // Defer attaching by one short beat so the login button click itself cannot dismiss the toast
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
  }, [isOpen, durationMs, clearAllTimers, triggerDismiss]);

  if (!isOpen) return null;

  return (
    <div
      aria-live="polite"
      role="status"
      className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[70] pointer-events-none px-4 w-full max-w-sm flex justify-center font-['Inter',sans-serif]"
    >
      <div
        className={`pointer-events-auto inline-flex items-center gap-3 pl-3.5 pr-2.5 py-2.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] border border-[#EAEAEA] dark:border-[#2A2D36] shadow-lg shadow-black/10 dark:shadow-black/40 transition-all duration-[180ms] ease-out ${
          isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95'
        }`}
      >
        <span className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        </span>

        <span className="text-xs sm:text-sm font-semibold tracking-tight text-[#111111] dark:text-[#F3F4F6] whitespace-nowrap">
          {message}
        </span>

        {/* 3. Explicit Close (×) Button */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            triggerDismiss(true);
          }}
          aria-label="Close login confirmation"
          title="Close"
          className="ml-1 w-7 h-7 rounded-xl text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111111] dark:hover:text-[#F3F4F6] hover:bg-[#F7F7F8] dark:hover:bg-[#20232A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
