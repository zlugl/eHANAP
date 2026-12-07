export type AppTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ehanap_theme';

/**
 * Reads persisted theme from localStorage, migrating any legacy "system"/"Light" value
 * cleanly to "light" so only "light" and "dark" exist.
 */
export function getStoredTheme(): AppTheme {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'light';
    const raw = (window.localStorage.getItem(THEME_STORAGE_KEY) || '').trim().toLowerCase();
    if (raw === 'dark') return 'dark';
    if (raw && raw !== 'light') {
      // Migrate legacy "system" or capitalized values to canonical "light"
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
    return 'light';
  } catch {
    return 'light';
  }
}

/**
 * Applies the selected theme across <html> (`data-theme` + `.dark` class + color-scheme)
 * and persists it in localStorage.
 */
export function applyTheme(theme: AppTheme): AppTheme {
  const normalized: AppTheme = theme === 'dark' ? 'dark' : 'light';
  try {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.setAttribute('data-theme', normalized);
      root.classList.toggle('dark', normalized === 'dark');
      root.style.colorScheme = normalized;

      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', normalized === 'dark' ? '#0E0F12' : '#111111');
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ehanap-theme-change', { detail: normalized }));
    }
  } catch {
    // Ignore DOM/storage errors in non-browser contexts
  }
  return normalized;
}

/**
 * Initializes the document theme on application boot.
 */
export function initTheme(): AppTheme {
  return applyTheme(getStoredTheme());
}
