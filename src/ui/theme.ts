// The light or dark appearance: the user's choice, stored in localStorage, and how it reaches the stylesheet.
import { useSyncExternalStore } from 'react';

/** What the user chose: light or dark, or whatever the system says. */
export type Theme = 'system' | 'light' | 'dark';
/** The two appearances the stylesheet knows; `system` resolves to one of them. */
export type Scheme = 'light' | 'dark';

export const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: 'Same as the system' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];
export const THEME_KEY = 'navlog.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
// What the browser's own chrome (the address bar on a phone) is tinted with, per scheme.
const META_COLORS: Record<Scheme, string> = { light: '#ffffff', dark: '#151c26' };

/** A stored or typed value as a theme; anything else means following the system. */
export const parseTheme = (v: string | null | undefined): Theme =>
  v === 'light' || v === 'dark' ? v : 'system';

/** The scheme a theme shows as, given whether the system prefers dark. */
export const resolveScheme = (theme: Theme, systemDark: boolean): Scheme =>
  theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

export const readTheme = (): Theme => parseTheme(localStorage.getItem(THEME_KEY));

/**
 * Puts the resolved scheme on <html> as `data-theme`, where `styles.css` switches the palette,
 * and tints the browser chrome to match. The inline script in `index.html` does the same before
 * the first paint; keep the two in step.
 */
export function applyScheme(scheme: Scheme, doc: Document = document) {
  doc.documentElement.dataset.theme = scheme;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[scheme]);
}

let theme: Theme = typeof localStorage === 'undefined' ? 'system' : readTheme();
const listeners = new Set<() => void>();
const apply = () => applyScheme(resolveScheme(theme, window.matchMedia(DARK_QUERY).matches));

/** Applies the stored theme and keeps following the system while that is the choice. Call once at startup. */
export function installTheme() {
  apply();
  window.matchMedia(DARK_QUERY).addEventListener('change', apply);
}

export function setTheme(next: Theme) {
  theme = next;
  if (next === 'system') localStorage.removeItem(THEME_KEY);
  else localStorage.setItem(THEME_KEY, next);
  apply();
  for (const l of listeners) l();
}

/** The chosen theme and a setter, for the settings. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const current = useSyncExternalStore<Theme>(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => theme,
    () => 'system',
  );
  return [current, setTheme];
}
