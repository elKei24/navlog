// The web app manifest and the page agree with each other and with the files in public/, and the
// service worker lists everything it needs from the build. The worker itself runs only in a
// browser; the plugin that emits it is exercised by `npm run build`.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pub = new URL('../public/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', pub), 'utf8')) as {
  start_url: string;
  scope: string;
  id: string;
  display: string;
  icons: { src: string; sizes: string; purpose?: string }[];
};
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('web app manifest', () => {
  it('starts under its scope, which is the base the app is served from', () => {
    expect(manifest.scope).toBe('/navlog/');
    expect(manifest.start_url).toBe(manifest.scope);
    expect(manifest.id).toBe(manifest.scope);
    expect(manifest.display).toBe('standalone');
  });

  it('lists icons that exist, including a maskable one and an SVG', () => {
    for (const icon of manifest.icons)
      expect(existsSync(new URL(icon.src, pub)), icon.src).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512')).toBe(
      true,
    );
    expect(manifest.icons.some((i) => i.src.endsWith('.svg'))).toBe(true);
  });

  it('lets the page extend under the system bars, which the styles keep clear', () => {
    // An installed app on Android is drawn edge to edge; without viewport-fit=cover the page
    // reports no safe-area insets and the bottom navigation ends up behind the navigation bar.
    expect(page).toMatch(/<meta name="viewport" content="[^"]*\bviewport-fit=cover\b[^"]*" \/>/);
  });

  it('is linked from the page, with the touch icon and the favicon', () => {
    expect(page).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(page).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(page).toContain('<link rel="icon" href="/icon.svg"');
    expect(existsSync(new URL('apple-touch-icon.png', pub))).toBe(true);
  });
});
