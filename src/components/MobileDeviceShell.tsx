import React from 'react';
import { Wifi, Battery, Signal, Smartphone, Monitor } from 'lucide-react';
import { MobilePreviewWidth, useViewportMode } from '../hooks/useViewportMode';

interface MobileDeviceShellProps {
  isMobileDeviceMode?: boolean;
  onToggleMobileMode?: () => void;
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenBookmarks?: () => void;
  children: React.ReactNode;
}

const WIDTH_PRESETS: Array<{ width: MobilePreviewWidth; label: string }> = [
  { width: 320, label: '320' },
  { width: 375, label: '375' },
  { width: 390, label: '390' },
  { width: 440, label: '440' },
];

export const MobileDeviceShell: React.FC<MobileDeviceShellProps> = ({ children }) => {
  const {
    isNativeMobile,
    isSimulatedMobile,
    togglePreviewMode,
    previewWidth,
    setPreviewWidth,
  } = useViewportMode();

  // On real mobile viewports (< 768px wide or < 500px tall), render edge-to-edge cleanly
  if (isNativeMobile) {
    return <div className="relative min-h-app-shell overflow-x-hidden">{children}</div>;
  }

  return (
    <div className="relative min-h-app-shell overflow-x-hidden">
      {isSimulatedMobile ? (
        /* ================= INSTANT LIVE MOBILE QA PREVIEW CONTAINER ================= */
        <div className="min-h-app-shell bg-slate-950/95 py-3 px-3 flex flex-col items-center justify-start gap-2.5">
          {/* Compact QA Viewport Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-full text-[11px] font-semibold border border-white/15">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Mobile QA Preview ({previewWidth}px)</span>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15">
              {WIDTH_PRESETS.map((preset) => (
                <button
                  key={preset.width}
                  type="button"
                  onClick={() => setPreviewWidth(preset.width)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    previewWidth === preset.width
                      ? 'bg-white text-slate-950'
                      : 'text-slate-200 hover:bg-white/15'
                  }`}
                  title={`Preview at ${preset.width}px width`}
                >
                  {preset.label}px
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={togglePreviewMode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold bg-white text-slate-950 hover:bg-slate-100 transition-all cursor-pointer shadow-sm active:scale-95"
              title="Switch back to Desktop View"
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desktop View</span>
            </button>
          </div>

          {/* Live Interactive Mobile Viewport (shares exact live React state, no iframe reload) */}
          <div
            style={{ width: `min(${previewWidth + 20}px, 96vw)` }}
            className="relative bg-slate-900 rounded-[44px] p-2.5 shadow-2xl border-4 border-slate-700/80 ring-1 ring-slate-600/50 transition-[width] duration-200"
          >
            <div className="relative bg-[var(--color-paper)] rounded-[34px] overflow-hidden flex flex-col w-full h-[min(844px,calc(100dvh-5.5rem))] shadow-inner">
              {/* Compact iOS Status Bar */}
              <div className="h-8 bg-[var(--color-paper-2)]/95 backdrop-blur-md px-5 flex items-center justify-between text-[var(--color-ink)] text-[11px] font-bold shrink-0 z-30 select-none border-b border-[var(--color-rule)]">
                <span>9:41</span>
                <div className="w-20 h-3.5 bg-slate-950 rounded-full" aria-hidden="true" />
                <div className="flex items-center gap-1.5 text-[var(--color-muted)]">
                  <Signal className="w-3 h-3" aria-hidden="true" />
                  <Wifi className="w-3 h-3" aria-hidden="true" />
                  <Battery className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </div>

              {/* Scrollable Live Mobile App Surface */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden relative flex flex-col">
                {children}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Desktop Workspace + Unobtrusive Bottom-Right QA Toggle Pill */
        <div className="min-h-app-shell">
          {children}
          <button
            type="button"
            onClick={togglePreviewMode}
            className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 px-3.5 min-h-[44px] py-2 rounded-full bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-semibold shadow-xl border border-[var(--color-rule)] hover:opacity-90 transition-all cursor-pointer active:scale-95 group focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            title="Toggle between Desktop View and Mobile View for QA"
          >
            <Smartphone
              className="w-4 h-4 text-[var(--color-accent)] group-hover:scale-110 transition-transform"
              aria-hidden="true"
            />
            <span>Mobile View</span>
          </button>
        </div>
      )}
    </div>
  );
};
