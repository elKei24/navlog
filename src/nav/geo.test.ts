import { describe, expect, it } from 'vitest';
import {
  bearingDeg,
  distanceNm,
  distanceToPathNm,
  insideRings,
  interpolate,
  midpoint,
  norm180,
  norm360,
  rhumbLine,
  rhumbMidpoint,
} from './geo';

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

describe('rhumbLine', () => {
  it('agrees with the great circle on short legs', () => {
    const r = rhumbLine(lecn, morella);
    expect(r.distance).toBeCloseTo(distanceNm(lecn, morella), 2);
    expect(Math.abs(r.bearing - bearingDeg(lecn, morella))).toBeLessThan(0.2);
  });
  it('gives the cardinal directions and a constant course along a parallel', () => {
    expect(rhumbLine({ lat: 40, lon: 0 }, { lat: 41, lon: 0 }).bearing).toBeCloseTo(0);
    expect(rhumbLine({ lat: 40, lon: 0 }, { lat: 40, lon: 5 }).bearing).toBeCloseTo(90);
    expect(rhumbLine({ lat: 40, lon: 5 }, { lat: 40, lon: 0 }).bearing).toBeCloseTo(270);
    expect(rhumbLine({ lat: 40, lon: 0 }, { lat: 40, lon: 1 }).distance).toBeCloseTo(
      60.04 * Math.cos((40 * Math.PI) / 180),
      1,
    );
  });
  it('handles the same point and the antimeridian', () => {
    expect(rhumbLine(lecn, lecn)).toEqual({ distance: 0, bearing: 0 });
    expect(rhumbLine({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 }).bearing).toBeCloseTo(90);
  });
  it('has a midpoint halfway along the line', () => {
    const m = rhumbMidpoint(lecn, morella);
    expect(rhumbLine(lecn, m).distance).toBeCloseTo(rhumbLine(m, morella).distance, 6);
    expect(rhumbLine(lecn, m).bearing).toBeCloseTo(rhumbLine(lecn, morella).bearing, 6);
    expect(rhumbMidpoint({ lat: 40, lon: 0 }, { lat: 40, lon: 2 })).toEqual({ lat: 40, lon: 1 });
  });
});

describe('distanceToPathNm', () => {
  // A line running north along the meridian of 11°E, in two segments.
  const line = [
    { lat: 48, lon: 11 },
    { lat: 48.05, lon: 11 },
    { lat: 48.1, lon: 11 },
  ];
  it('is the perpendicular distance beside a segment', () => {
    const at = { lat: 48.03, lon: 11.05 };
    expect(distanceToPathNm(at, line)).toBeCloseTo(distanceNm(at, { lat: 48.03, lon: 11 }), 2);
  });
  it('is the distance to the end beyond the line', () => {
    const at = { lat: 48.2, lon: 11.02 };
    expect(distanceToPathNm(at, line)).toBeCloseTo(distanceNm(at, line[2]!), 2);
  });
  it('is zero on the line', () => {
    expect(distanceToPathNm({ lat: 48.07, lon: 11 }, line)).toBeCloseTo(0);
  });
  it('takes a single point as it is and an empty path as out of reach', () => {
    const at = { lat: 48, lon: 11.1 };
    expect(distanceToPathNm(at, [line[0]!])).toBeCloseTo(distanceNm(at, line[0]!), 2);
    expect(distanceToPathNm(at, [])).toBe(Infinity);
  });
});

describe('insideRings', () => {
  const square = (lat: number, lon: number, size: number) => [
    { lat, lon },
    { lat, lon: lon + size },
    { lat: lat + size, lon: lon + size },
    { lat: lat + size, lon },
    { lat, lon },
  ];
  const lake = square(48, 11, 0.3);
  const island = square(48.1, 11.1, 0.1);
  it('tells inside from outside', () => {
    expect(insideRings({ lat: 48.05, lon: 11.05 }, [lake])).toBe(true);
    expect(insideRings({ lat: 48.05, lon: 11.35 }, [lake])).toBe(false);
    expect(insideRings({ lat: 47.95, lon: 11.05 }, [lake])).toBe(false);
  });
  it('takes a hole as outside', () => {
    expect(insideRings({ lat: 48.15, lon: 11.15 }, [lake, island])).toBe(false);
    expect(insideRings({ lat: 48.25, lon: 11.15 }, [lake, island])).toBe(true);
  });
  it('is false without rings', () => {
    expect(insideRings({ lat: 48, lon: 11 }, [])).toBe(false);
  });
});
