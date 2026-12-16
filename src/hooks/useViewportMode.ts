import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ViewportMode = 'mobile' | 'desktop';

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

export interface ViewportModeContextValue {
  /** Active layout mode derived strictly from actual viewport dimensions */
  mode: ViewportMode;
  isMobile: boolean;
  isDesktop: boolean;
  /** True when the browser viewport is < 768px wide OR < 500px tall */
  isNativeMobile: boolean;
}

const ViewportModeContext = createContext<ViewportModeContextValue | null>(null);

export const ViewportModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isNativeMobile, setIsNativeMobile] = useState<boolean>(() => evaluateNativeMobile());

  useEffect(() => {
    // Clean up any legacy QA preview override keys from earlier sessions
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem('ehanap_viewport_override_v1');
        window.sessionStorage.removeItem('ehanap_mobile_preview_width_v1');
      }
    } catch {
      // Ignore storage access errors
    }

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

  const effectiveMode: ViewportMode = isNativeMobile ? 'mobile' : 'desktop';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-viewport-mode', effectiveMode);
    document.documentElement.removeAttribute('data-simulated-mobile');
  }, [effectiveMode]);

  const value = useMemo<ViewportModeContextValue>(
    () => ({
      mode: effectiveMode,
      isMobile: effectiveMode === 'mobile',
      isDesktop: effectiveMode === 'desktop',
      isNativeMobile,
    }),
    [effectiveMode, isNativeMobile]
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
  };
}
