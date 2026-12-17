// The service worker: keeps a copy of the built app on the device, so that it opens without a
// connection and the browser offers to install it. The Vite plugin in vite.config.ts compiles this
// file to sw.js and fills in the placeholders from the build: the page and every other file of
// the build go into one cache, named after the build, and are served from there. A new build
// makes a new worker; it fills its own cache while the old one still serves, then takes over at
// once and drops the old caches, and the open pages reload (see src/pwa.ts). The map tiles come
// from other origins and are not touched here.
//
// The page is written into the cache from the text below, never fetched: the browser may hold a
// page the server let it keep (GitHub Pages: ten minutes) and would answer a fetch during an
// update with the previous one, whose scripts are gone from the server, leaving the app blank.
// The chunks and stylesheets are named after their content, so a cached copy is the right one;
// the files of public/ are not and are fetched past the HTTP cache.
//
// This file is compiled on its own, with the DOM typings of the rest of the project, so the few
// worker types it needs are declared here instead of pulling in the webworker lib.

/** The base the app is served under, which is the URL of the page. Filled in by the build. */
declare const __BASE__: string;
/** index.html of this build, as text. Filled in by the build. */
declare const __PAGE__: string;
/** The chunks and stylesheets of the build, as URLs under the base, each named after its content. Filled in by the build. */
declare const __ASSETS__: string[];
/** The files of public/, as URLs under the base, whose names do not change with their content. Filled in by the build. */
declare const __STATICS__: string[];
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
const base = __BASE__;

sw.addEventListener('install', (e) => {
  // Take over as soon as the cache is complete, instead of waiting for the old pages to close.
  e.waitUntil(
    caches
      .open(__CACHE__)
      .then((cache) =>
        Promise.all([
          cache.put(
            base,
            new Response(__PAGE__, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
          ),
          cache.addAll(__ASSETS__),
          cache.addAll(__STATICS__.map((f) => new Request(f, { cache: 'reload' }))),
        ]),
      )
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
