import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export interface EmployerLogoFrameProps {
  logoUrl?: string | null;
  companyName: string;
  size?: 'sm' | 'lg';
  enableLightbox?: boolean;
}

export const EmployerLogoFrame: React.FC<EmployerLogoFrameProps> = ({
  logoUrl,
  companyName,
  size = 'sm',
  enableLightbox = false,
}) => {
  const [broken, setBroken] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const cleanUrl = (logoUrl || '').trim();

  useEffect(() => {
    setBroken(false);
    setLightboxOpen(false);
  }, [cleanUrl, companyName]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const hasValidLogo = Boolean(cleanUrl && !broken);
  const sizeClasses =
    size === 'lg'
      ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl'
      : 'w-10 h-10 rounded-xl';
  const imgPadding = size === 'lg' ? 'p-1' : 'p-0.5';

  if (!hasValidLogo) {
    return (
      <div
        aria-hidden="true"
        className={`${sizeClasses} shrink-0 overflow-hidden border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/10`}
      />
    );
  }

  const frameContent = (
    <img
      src={cleanUrl}
      alt={`${companyName} logo`}
      onError={() => setBroken(true)}
      className={`w-full h-full object-contain ${imgPadding}`}
      loading="lazy"
      decoding="async"
    />
  );

  if (!enableLightbox) {
    return (
      <div
        className={`${sizeClasses} shrink-0 overflow-hidden border border-slate-200 dark:border-white/15 bg-white`}
      >
        {frameContent}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        aria-label="View employer logo"
        className={`${sizeClasses} shrink-0 overflow-hidden border border-slate-200 dark:border-white/15 bg-white cursor-zoom-in hover:border-[#0B5FFF] transition-colors focus-visible:outline-2 focus-visible:outline-[#0B5FFF]`}
      >
        {frameContent}
      </button>

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${companyName} logo preview`}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close logo preview"
            className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col items-center gap-3"
          >
            <img
              src={cleanUrl}
              alt={`${companyName} logo`}
              className="max-h-[65vh] w-auto object-contain"
            />
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wide text-center">
              {companyName}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
