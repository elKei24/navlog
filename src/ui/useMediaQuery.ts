import { useSyncExternalStore } from 'react';

/** True while the media query matches, updated live. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Phone-sized screens get one view at a time instead of map plus table. */
export const NARROW = '(max-width: 800px)';

/** A device with a pointer that can hover, i.e. a mouse: help opens on hover there, on a tap elsewhere. */
export const HOVER = '(hover: hover)';
