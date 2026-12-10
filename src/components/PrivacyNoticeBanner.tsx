import React, { useState } from 'react';
import { Shield, X } from 'lucide-react';

const DISMISS_STORAGE_KEY = 'ehanap_privacy_notice_dismissed_v1';

interface PrivacyNoticeBannerProps {
  onOpenPrivacyPolicy: () => void;
}

export const PrivacyNoticeBanner: React.FC<PrivacyNoticeBannerProps> = ({
  onOpenPrivacyPolicy,
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(DISMISS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <aside
      role="region"
      aria-label="Data Privacy and Local Storage Notice"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-md z-[45] bg-[var(--color-paper-2)] text-[var(--color-ink)] rounded-2xl border border-[var(--color-rule)] shadow-[var(--shadow-card)] p-3.5 sm:p-4 font-body"
    >
      <div className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-[10px] bg-[var(--color-paper-3)] border border-[var(--color-rule)] text-[var(--color-green)] flex items-center justify-center shrink-0 mt-0.5">
          <Shield className="w-4 h-4" aria-hidden="true" />
        </span>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--color-ink)]">
              Data Privacy &amp; Local Storage Notice (RA 10173)
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss privacy notice"
              className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 inline-flex items-center justify-center rounded-full text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[var(--color-muted)] leading-relaxed">
            eHANAP uses browser <code className="text-[var(--color-ink)]">localStorage</code> for session continuity and cookieless performance analytics—no third-party ad cookies. Learn how we protect your data under RA 10173.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[var(--color-ink)] hover:opacity-90 text-[var(--color-paper)] text-xs font-semibold transition-opacity cursor-pointer"
            >
              Got it
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPrivacyPolicy();
                handleDismiss();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-full bg-[var(--color-paper-3)] hover:bg-[var(--color-rule)] text-[var(--color-ink)] text-xs font-medium border border-[var(--color-rule)] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
