import React from 'react';
import {
  Wifi,
  Battery,
  Signal,
  Smartphone
} from 'lucide-react';

interface MobileDeviceShellProps {
  isMobileDeviceMode: boolean;
  onToggleMobileMode: () => void;
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenBookmarks?: () => void;
  children: React.ReactNode;
}

export const MobileDeviceShell: React.FC<MobileDeviceShellProps> = ({
  isMobileDeviceMode,
  onToggleMobileMode,
  children
}) => {
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (isInIframe) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-dvh">
      {isMobileDeviceMode ? (
        /* ================= MOBILE DEVICE SHELL CONTAINER ================= */
        <div className="min-h-dvh bg-slate-900/95 py-4 px-4 flex flex-col items-center justify-center">
          {/* Header indicator & exit button */}
          <div className="flex flex-wrap items-center justify-center gap-3 mb-3 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-[11px] font-semibold border border-white/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Mobile Smartphone Preview (390×844) • eHANAP PESO Roxas</span>
            </div>
            <button
              type="button"
              onClick={onToggleMobileMode}
              className="px-3 py-1.5 min-h-[32px] rounded-full text-[11px] font-bold bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer shadow-sm active:scale-95"
              title="Return to full browser view"
            >
              Exit Mobile Frame
            </button>
          </div>

          {/* Realistic Smartphone Chassis Frame with true 390:844 aspect ratio */}
          <div className="relative w-[min(414px,92vw)] bg-slate-950 rounded-[48px] p-3 shadow-2xl border-4 border-slate-700/80 ring-1 ring-slate-600/50">
            <div className="relative bg-[var(--color-paper)] rounded-[38px] overflow-hidden flex flex-col w-full aspect-[390/844] max-h-[calc(100dvh-6.5rem)] shadow-inner">
              {/* Compact Status Bar */}
              <div className="h-9 bg-[var(--color-paper-2)]/95 backdrop-blur-md px-6 flex items-center justify-between text-[var(--color-ink)] text-xs font-bold shrink-0 z-30 select-none border-b border-[var(--color-rule)]">
                <span>9:41</span>
                <div className="w-24 h-4 bg-slate-900 rounded-full flex items-center justify-end pr-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-700" />
                </div>
                <div className="flex items-center gap-1.5 text-[var(--color-muted)]">
                  <Signal className="w-3.5 h-3.5" aria-hidden="true" />
                  <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                  <Battery className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>

              {/* True Responsive Mobile Viewport */}
              <iframe
                src={typeof window !== 'undefined' ? window.location.href : '/'}
                title="eHANAP Mobile Smartphone Preview"
                className="w-full flex-1 border-0 bg-[var(--color-paper)]"
              />
            </div>
          </div>
        </div>
      ) : (
        /* Normal Responsive Mode */
        <div>
          {children}
          {/* Desktop/Tablet Mobile Preview Toggle Button */}
          <button
            type="button"
            onClick={onToggleMobileMode}
            className="hidden lg:inline-flex fixed bottom-5 right-5 z-40 items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-semibold shadow-xl border border-[var(--color-rule)] hover:opacity-90 transition-all cursor-pointer active:scale-95 group focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            title="Preview app inside smartphone chassis"
          >
            <Smartphone className="w-4 h-4 text-[var(--color-accent)] group-hover:scale-110 transition-transform" />
            <span>Mobile Device Frame</span>
          </button>
        </div>
      )}
    </div>
  );
};
