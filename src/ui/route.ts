// The route lives in the URL fragment, because the app is static files on GitHub Pages: a path
// like /navlog/<id>/print would need the server to answer it with index.html.
//
//   #/<navlog id>         the navlog in the editor
//   #/<navlog id>/print   its print view
//
// No fragment means "the navlog that was open last".

import { useMemo, useSyncExternalStore } from 'react';

export interface Route {
  /** The navlog the URL names, or null when it names none. */
  navlogId: string | null;
  print: boolean;
}

export function parseRoute(hash: string): Route {
  const [id = '', page] = hash.replace(/^#\/?/, '').split('/');
  let navlogId: string | null;
  try {
    navlogId = decodeURIComponent(id) || null;
  } catch {
    navlogId = null;
  }
  return { navlogId, print: navlogId !== null && page === 'print' };
}

/** The fragment for a route, with its `#`, or an empty string for the route without a navlog. */
export function formatRoute(route: Route): string {
  if (route.navlogId === null) return '';
  return `#/${encodeURIComponent(route.navlogId)}${route.print ? '/print' : ''}`;
}

const listeners = new Set<() => void>();

/**
 * Goes to a route. With `replace` the current history entry is rewritten, so that the browser's
 * Back button does not stop there.
 */
export function navigate(route: Route, { replace = false } = {}) {
  const hash = formatRoute(route);
  if (hash === formatRoute(parseRoute(location.hash))) return;
  const url = location.pathname + location.search + hash;
  // pushState rather than location.hash, because that reports the change only in a later task,
  // and a navlog that was just created has to be on screen with the render that follows.
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  for (const l of listeners) l();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Back, Forward and a fragment typed into the address bar.
  window.addEventListener('popstate', onChange);
  window.addEventListener('hashchange', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('hashchange', onChange);
  };
}

/** The route in the address bar, updated live. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return useMemo(() => parseRoute(hash), [hash]);
}
