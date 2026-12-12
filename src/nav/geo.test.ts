import { describe, expect, it } from 'vitest';
import { bearingDeg, distanceNm, interpolate, midpoint, norm180, norm360 } from './geo';

const lecn = { lat: 40.2139, lon: 0.0733 }; // Castellón airfield
const morella = { lat: 40.6194, lon: -0.1 };

describe('distanceNm', () => {
  it('is zero for the same point and symmetric', () => {
    expect(distanceNm(lecn, lecn)).toBe(0);
    expect(distanceNm(lecn, morella)).toBeCloseTo(distanceNm(morella, lecn));
  });
  it('is 60 NM per degree of latitude', () => {
    expect(distanceNm({ lat: 40, lon: 0 }, { lat: 41, lon: 0 })).toBeCloseTo(60.04, 1);
  });
  it('gives a plausible Castellón–Morella distance', () => {
    expect(distanceNm(lecn, morella)).toBeGreaterThan(24);
    expect(distanceNm(lecn, morella)).toBeLessThan(27);
  });
});

describe('bearingDeg', () => {
  it('gives the cardinal directions', () => {
    expect(bearingDeg({ lat: 40, lon: 0 }, { lat: 41, lon: 0 })).toBeCloseTo(0);
    expect(bearingDeg({ lat: 40, lon: 0 }, { lat: 39, lon: 0 })).toBeCloseTo(180);
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(90);
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: -1 })).toBeCloseTo(270);
  });
});

describe('interpolate', () => {
  it('returns the endpoints and a midpoint in between', () => {
    expect(interpolate(lecn, morella, 0)).toEqual(lecn);
    expect(interpolate(lecn, morella, 1).lat).toBeCloseTo(morella.lat);
    const m = midpoint(lecn, morella);
    expect(distanceNm(lecn, m)).toBeCloseTo(distanceNm(m, morella), 6);
  });
});

describe('normalisation', () => {
  it('wraps angles', () => {
    expect(norm360(-10)).toBe(350);
    expect(norm360(370)).toBe(10);
    expect(norm180(190)).toBe(-170);
    expect(norm180(180)).toBe(180);
  });
});
