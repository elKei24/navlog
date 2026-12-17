// The service worker: keeps a copy of the built app on the device, so that it opens without a
// connection and the browser offers to install it. The Vite plugin in vite.config.ts compiles this
// file to sw.js and fills in the two placeholders from the build: every file of the build goes
// into one cache, named after the build, and is served from there. A new build makes a new
// worker; it fills its own cache while the old one still serves, then takes over at once and
// drops the old caches, and the open pages reload (see src/pwa.ts). The map tiles come from
// other origins and are not touched here.
//
// This file is compiled on its own, with the DOM typings of the rest of the project, so the few
// worker types it needs are declared here instead of pulling in the webworker lib.

/** The files of the build, as URLs under the base, with the base itself for index.html. Filled in by the build. */
declare const __PRECACHE__: string[];
/** The cache name, "navlog-" plus a hash of the build. Filled in by the build. */
declare const __CACHE__: string;

interface ExtendableEvent extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(r: Promise<Response> | Response): void;
}
interface ServiceWorkerScope {
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', listener: (e: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (e: FetchEvent) => void): void;
}

const sw = self as unknown as ServiceWorkerScope;
const CACHE_PREFIX = 'navlog-';
// The first entry is the base, under which index.html is served.
const base = __PRECACHE__[0]!;

sw.addEventListener('install', (e) => {
  // Take over as soon as the cache is complete, instead of waiting for the old pages to close.
  e.waitUntil(
    caches
      .open(__CACHE__)
      .then((cache) => cache.addAll(__PRECACHE__))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== __CACHE__)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(base)) return;
  // Every address of the app (the navlog is in the fragment, which never reaches here) is the
  // one page. Anything else of the build is served from the cache, and fetched if it is not
  // there, which only happens for a file the build did not list. Nothing in the build varies with
  // the request, so a `Vary` header of the server (the preview server sends `Vary: Origin`) must
  // not keep the page's CORS requests for its scripts from matching what the install fetched.
  const cached =
    request.mode === 'navigate'
      ? caches.match(base)
      : caches.match(request, { ignoreSearch: true, ignoreVary: true });
  e.respondWith(cached.then((r) => r ?? fetch(request)));
});
