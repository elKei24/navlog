import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute } from './route';

describe('parseRoute', () => {
  it('names no navlog without a fragment', () => {
    for (const hash of ['', '#', '#/'])
      expect(parseRoute(hash)).toEqual({ navlogId: null, print: false });
  });

  it('reads the navlog id', () => {
    expect(parseRoute('#/abc-123')).toEqual({ navlogId: 'abc-123', print: false });
    expect(parseRoute('#/abc-123/')).toEqual({ navlogId: 'abc-123', print: false });
  });

  it('reads the print view', () => {
    expect(parseRoute('#/abc-123/print')).toEqual({ navlogId: 'abc-123', print: true });
  });

  it('opens the editor for a page it does not know', () => {
    expect(parseRoute('#/abc-123/nonsense')).toEqual({ navlogId: 'abc-123', print: false });
  });

  it('has no print view without a navlog', () => {
    expect(parseRoute('#//print')).toEqual({ navlogId: null, print: false });
  });

  it('survives a broken escape', () => {
    expect(parseRoute('#/%E0%A4%A/print')).toEqual({ navlogId: null, print: false });
  });
});

describe('formatRoute', () => {
  it('is empty without a navlog', () => {
    expect(formatRoute({ navlogId: null, print: false })).toBe('');
    expect(formatRoute({ navlogId: null, print: true })).toBe('');
  });

  it('writes the navlog and the print view', () => {
    expect(formatRoute({ navlogId: 'abc-123', print: false })).toBe('#/abc-123');
    expect(formatRoute({ navlogId: 'abc-123', print: true })).toBe('#/abc-123/print');
  });

  it('round-trips ids that need escaping', () => {
    for (const navlogId of ['a/b', 'a b#c', 'ä%'])
      for (const print of [false, true])
        expect(parseRoute(formatRoute({ navlogId, print }))).toEqual({ navlogId, print });
  });
});
