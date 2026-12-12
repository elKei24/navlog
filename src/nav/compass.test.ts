import { describe, expect, it } from 'vitest';
import { deviation, identityCard } from './compass';

// Deviation card of EC-MTP from the Excel "Airplanes" sheet.
const ecmtp = [355, 26, 58, 90, 123, 155, 183, 211, 239, 266, 295, 324];

describe('deviation', () => {
  it('is zero for an identity card', () => {
    for (let h = 0; h < 360; h += 7) expect(deviation(identityCard(), h)).toBeCloseTo(0);
  });
  it('returns the card values at the card headings', () => {
    expect(deviation(ecmtp, 0)).toBeCloseTo(-5);
    expect(deviation(ecmtp, 120)).toBeCloseTo(3);
    expect(deviation(ecmtp, 330)).toBeCloseTo(-6);
  });
  it('interpolates between card headings and across north', () => {
    expect(deviation(ecmtp, 15)).toBeCloseTo(-4.5, 0);
    expect(deviation(ecmtp, 345)).toBeCloseTo(-5.5, 0);
  });
  it('ignores an incomplete card', () => {
    expect(deviation([1, 2, 3], 90)).toBe(0);
  });
});
