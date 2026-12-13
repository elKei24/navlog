import { describe, expect, it } from 'vitest';
import { applyScheme, parseTheme, resolveScheme } from './theme';

describe('parseTheme', () => {
  it('keeps the two explicit choices', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
  });

  it('follows the system for anything else', () => {
    for (const v of [null, undefined, '', 'system', 'auto', 'DARK'])
      expect(parseTheme(v)).toBe('system');
  });
});

describe('resolveScheme', () => {
  it('takes an explicit choice regardless of the system', () => {
    expect(resolveScheme('light', true)).toBe('light');
    expect(resolveScheme('dark', false)).toBe('dark');
  });

  it('follows the system otherwise', () => {
    expect(resolveScheme('system', true)).toBe('dark');
    expect(resolveScheme('system', false)).toBe('light');
  });
});

describe('applyScheme', () => {
  const fakeDocument = () => {
    const meta = new Map<string, string>();
    const dataset: Record<string, string> = {};
    const doc = {
      documentElement: { dataset },
      querySelector: () => ({ setAttribute: (k: string, v: string) => meta.set(k, v) }),
    } as unknown as Document;
    return { doc, dataset, meta };
  };

  it('writes the scheme to <html> and tints the browser chrome', () => {
    const { doc, dataset, meta } = fakeDocument();
    applyScheme('dark', doc);
    expect(dataset.theme).toBe('dark');
    expect(meta.get('content')).toMatch(/^#[0-9a-f]{6}$/);
    applyScheme('light', doc);
    expect(dataset.theme).toBe('light');
    expect(meta.get('content')).toBe('#ffffff');
  });
});
