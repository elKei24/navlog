import { describe, expect, it } from 'vitest';
import { isaTemp, pressureAltitude, trueAirspeed, windTriangle } from './air';

describe('trueAirspeed', () => {
  // Values the Excel navlog used for OO-WAR, QNH standard.
  it('matches the hand-computed navlog values', () => {
    expect(trueAirspeed(100, 3000, 17)).toBeCloseTo(106, 0);
    expect(trueAirspeed(80, 2500, 17)).toBeCloseTo(84, 0);
    expect(trueAirspeed(90, 3750, 16)).toBeCloseTo(97, 0);
    expect(trueAirspeed(100, 5000, 16)).toBeCloseTo(110, 0);
  });
  it('equals CAS at sea level ISA', () => {
    expect(trueAirspeed(100, 0, 15)).toBeCloseTo(100, 6);
  });
});

describe('pressureAltitude', () => {
  it('is the altitude at standard QNH and higher at low QNH', () => {
    expect(pressureAltitude(3000, 1013.25)).toBe(3000);
    expect(pressureAltitude(3000, 1003.25)).toBeCloseTo(3270);
  });
});

describe('isaTemp', () => {
  it('drops about 2 °C per 1000 ft', () => {
    expect(isaTemp(0)).toBe(15);
    expect(isaTemp(5000)).toBeCloseTo(5.1);
  });
});

describe('windTriangle', () => {
  it('reproduces the first navlog leg (TC 288, TAS 84, wind 060/10)', () => {
    const t = windTriangle(288, 84, 60, 10);
    expect(t.wca).toBeCloseTo(5.1, 1);
    expect(Math.round(t.th)).toBe(293);
    expect(Math.round(t.gs)).toBe(90);
  });
  it('reproduces a left correction (TC 305, TAS 108, wind 140/14)', () => {
    const t = windTriangle(305, 108, 140, 14);
    expect(Math.round(t.wca)).toBe(-2);
    expect(Math.round(t.th)).toBe(303);
    expect(Math.round(t.gs)).toBe(121);
  });
  it('handles headwind, tailwind and calm', () => {
    expect(windTriangle(90, 100, 90, 20)).toMatchObject({ wca: 0, th: 90 });
    expect(windTriangle(90, 100, 90, 20).gs).toBeCloseTo(80);
    expect(windTriangle(90, 100, 270, 20).gs).toBeCloseTo(120);
    expect(windTriangle(350, 100, 0, 0)).toMatchObject({ wca: 0, th: 350, gs: 100 });
  });
  it('wraps the heading across north', () => {
    const t = windTriangle(358, 100, 90, 20);
    expect(t.th).toBeGreaterThan(5);
    expect(t.th).toBeLessThan(15);
  });
});
