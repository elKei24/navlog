import { describe, expect, it } from 'vitest';
import { magneticVariation } from './variation';

describe('magneticVariation', () => {
  it('is about 1.5° east near Morella in 2026', () => {
    expect(magneticVariation({ lat: 40.6, lon: -0.1 }, new Date('2026-04-11'))).toBeCloseTo(1.5, 0);
  });
  it('is west in the eastern USA', () => {
    expect(magneticVariation({ lat: 40.7, lon: -74 }, new Date('2026-04-11'))).toBeLessThan(-10);
  });
  it('accepts dates outside the model validity', () => {
    expect(() => magneticVariation({ lat: 40.6, lon: -0.1 }, new Date('2040-01-01'))).not.toThrow();
  });
});
