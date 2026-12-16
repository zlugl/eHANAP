import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ViewportMode = 'mobile' | 'desktop';
export type ViewportOverride = 'auto' | 'mobile' | 'desktop';
export type MobilePreviewWidth = 320 | 375 | 390 | 440;

const OVERRIDE_STORAGE_KEY = 'ehanap_viewport_override_v1';
const PREVIEW_WIDTH_STORAGE_KEY = 'ehanap_mobile_preview_width_v1';

const MOBILE_WIDTH_QUERY = '(max-width: 767px)';
const LANDSCAPE_PHONE_HEIGHT_QUERY = '(max-height: 499px)';

function evaluateNativeMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return (
    window.matchMedia(MOBILE_WIDTH_QUERY).matches ||
    window.matchMedia(LANDSCAPE_PHONE_HEIGHT_QUERY).matches
  );
}

function readStoredOverride(): ViewportOverride {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return 'auto';
    const raw = window.sessionStorage.getItem(OVERRIDE_STORAGE_KEY);
    if (raw === 'mobile' || raw === 'desktop' || raw === 'auto') return raw;
    return 'auto';
  } catch {
    return 'auto';
  }
}

function readStoredPreviewWidth(): MobilePreviewWidth {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return 390;
    const num = Number(window.sessionStorage.getItem(PREVIEW_WIDTH_STORAGE_KEY));
    if (num === 320 || num === 375 || num === 390 || num === 440) return num;
    return 390;
  } catch {
    return 390;
  }
}

export interface ViewportModeContextValue {
  /** Effective layout mode taking both native viewport and QA override into account */
  mode: ViewportMode;
  isMobile: boolean;
  isDesktop: boolean;
  /** True when the physical browser viewport is < 768px wide OR < 500px tall */
  isNativeMobile: boolean;
  /** True when QA Preview Toggle is forcing Mobile View on a desktop browser */
  isSimulatedMobile: boolean;
  overrideMode: ViewportOverride;
  setOverrideMode: (next: ViewportOverride) => void;
  togglePreviewMode: () => void;
  previewWidth: MobilePreviewWidth;
  setPreviewWidth: (width: MobilePreviewWidth) => void;
}

const ViewportModeContext = createContext<ViewportModeContextValue | null>(null);

export const ViewportModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isNativeMobile, setIsNativeMobile] = useState<boolean>(() => evaluateNativeMobile());
  const [overrideMode, setOverrideModeState] = useState<ViewportOverride>(() => readStoredOverride());
  const [previewWidth, setPreviewWidthState] = useState<MobilePreviewWidth>(() =>
    readStoredPreviewWidth()
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const widthMql = window.matchMedia(MOBILE_WIDTH_QUERY);
    const heightMql = window.matchMedia(LANDSCAPE_PHONE_HEIGHT_QUERY);

    const handleChange = () => {
      setIsNativeMobile(widthMql.matches || heightMql.matches);
    };

    handleChange();

    // Support both modern addEventListener and legacy Safari (iOS 12/13 on iPhone 6) addListener
    const addListener = (mql: MediaQueryList) => {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleChange);
        return () => mql.removeEventListener('change', handleChange);
      }
      if (typeof mql.addListener === 'function') {
        mql.addListener(handleChange);
        return () => mql.removeListener(handleChange);
      }
      return () => {};
    };

    const removeWidth = addListener(widthMql);
    const removeHeight = addListener(heightMql);

    window.addEventListener('orientationchange', handleChange);
    return () => {
      removeWidth();
      removeHeight();
      window.removeEventListener('orientationchange', handleChange);
    };
  }, []);

  const setOverrideMode = useCallback((next: ViewportOverride) => {
    setOverrideModeState(next);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (next === 'auto') {
          window.sessionStorage.removeItem(OVERRIDE_STORAGE_KEY);
        } else {
          window.sessionStorage.setItem(OVERRIDE_STORAGE_KEY, next);
        }
      }
    } catch {
      // Ignore private browsing storage restrictions
    }
  }, []);

  const setPreviewWidth = useCallback((width: MobilePreviewWidth) => {
    setPreviewWidthState(width);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(PREVIEW_WIDTH_STORAGE_KEY, String(width));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const effectiveMode: ViewportMode = useMemo(() => {
    if (overrideMode === 'mobile') return 'mobile';
    if (overrideMode === 'desktop') return 'desktop';
    return isNativeMobile ? 'mobile' : 'desktop';
  }, [overrideMode, isNativeMobile]);

  const togglePreviewMode = useCallback(() => {
    setOverrideMode(effectiveMode === 'mobile' ? 'desktop' : 'mobile');
  }, [effectiveMode, setOverrideMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-viewport-mode', effectiveMode);
    document.documentElement.setAttribute(
      'data-simulated-mobile',
      !isNativeMobile && effectiveMode === 'mobile' ? 'true' : 'false'
    );
  }, [effectiveMode, isNativeMobile]);

  const value = useMemo<ViewportModeContextValue>(
    () => ({
      mode: effectiveMode,
      isMobile: effectiveMode === 'mobile',
      isDesktop: effectiveMode === 'desktop',
      isNativeMobile,
      isSimulatedMobile: !isNativeMobile && effectiveMode === 'mobile',
      overrideMode,
      setOverrideMode,
      togglePreviewMode,
      previewWidth,
      setPreviewWidth,
    }),
    [
      effectiveMode,
      isNativeMobile,
      overrideMode,
      setOverrideMode,
      togglePreviewMode,
      previewWidth,
      setPreviewWidth,
    ]
  );

  return React.createElement(ViewportModeContext.Provider, { value }, children);
};

export function useViewportMode(): ViewportModeContextValue {
  const ctx = useContext(ViewportModeContext);
  const [fallbackNativeMobile, setFallbackNativeMobile] = useState<boolean>(() =>
    evaluateNativeMobile()
  );

  useEffect(() => {
    if (ctx) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const widthMql = window.matchMedia(MOBILE_WIDTH_QUERY);
    const heightMql = window.matchMedia(LANDSCAPE_PHONE_HEIGHT_QUERY);
    const handleChange = () => {
      setFallbackNativeMobile(widthMql.matches || heightMql.matches);
    };
    handleChange();
    if (typeof widthMql.addEventListener === 'function') {
      widthMql.addEventListener('change', handleChange);
      heightMql.addEventListener('change', handleChange);
      return () => {
        widthMql.removeEventListener('change', handleChange);
        heightMql.removeEventListener('change', handleChange);
      };
    }
    return undefined;
  }, [ctx]);

  if (ctx) return ctx;

  const mode: ViewportMode = fallbackNativeMobile ? 'mobile' : 'desktop';
  return {
    mode,
    isMobile: mode === 'mobile',
    isDesktop: mode === 'desktop',
    isNativeMobile: fallbackNativeMobile,
    isSimulatedMobile: false,
    overrideMode: 'auto',
    setOverrideMode: () => {},
    togglePreviewMode: () => {},
    previewWidth: 390,
    setPreviewWidth: () => {},
  };
}
