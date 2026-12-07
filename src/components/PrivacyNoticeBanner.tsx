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
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-40 bg-[#FFFFFF] text-[#111111] rounded-[20px] border border-[#EAEAEA] shadow-lg p-4 font-['Inter',sans-serif]"
    >
      <div className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-[10px] bg-[#F7F7F8] border border-[#EAEAEA] text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
          <Shield className="w-4 h-4" aria-hidden="true" />
        </span>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#111111]">
              Data Privacy &amp; Local Storage Notice (RA 10173)
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss privacy notice"
              className="p-1 rounded-full text-[#525866] hover:text-[#111111] hover:bg-[#F7F7F8] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[#525866] leading-relaxed">
            eHANAP uses browser <code className="text-[#111111]">localStorage</code> for session continuity and cookieless performance analytics—no third-party ad cookies. Learn how we protect your data under RA 10173.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3.5 py-1.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Got it
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPrivacyPolicy();
                handleDismiss();
              }}
              className="px-3 py-1.5 rounded-full bg-[#F7F7F8] hover:bg-[#EAEAEA] text-[#111111] text-xs font-medium border border-[#EAEAEA] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
