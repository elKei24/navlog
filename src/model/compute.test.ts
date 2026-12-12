import { describe, expect, it } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { compute, derivedCas, fmtHeading, fmtSigned, formatMinutes } from './compute';

const aircraft = newAircraft({
  registration: 'OO-WAR',
  cruiseCas: 100,
  climbCas: 80,
  fuelFlow: 12,
  climbRate: 500,
});

function navlog() {
  return newNavlog({
    date: '2026-04-11',
    aircraftId: aircraft.id,
    fuelOnBoard: 48,
    taxiFuel: 0.8,
    reserveMinutes: 30,
    alternateFuel: 1.7,
    extraDistance: 3,
    waypoints: [
      newWaypoint({
        name: 'LECN',
        lat: 40.2139,
        lon: 0.0733,
        altitude: 2000,
        weather: { windDir: 60, windSpeed: 10, temp: 17, qnh: 1013 },
      }),
      newWaypoint({ name: 'Embalse', lat: 40.2616, lon: -0.0955, altitude: 3000 }),
      newWaypoint({
        name: 'Lucena del Cid',
        lat: 40.1364,
        lon: -0.2847,
        altitude: 3000,
        weather: { windDir: 50, windSpeed: 8 },
      }),
    ],
  });
}

describe('compute', () => {
  it('derives one leg per pair of waypoints with consistent totals', () => {
    const c = compute(navlog(), aircraft);
    expect(c.legs).toHaveLength(2);
    expect(c.totalDistance).toBeCloseTo(c.legs[0]!.distance + c.legs[1]!.distance);
    expect(c.legs[1]!.remainingDistance).toBe(0);
    expect(c.legs[0]!.remainingDistance).toBeCloseTo(c.legs[1]!.distance);
    expect(c.legs[1]!.remainingFuel).toBeCloseTo(48 - 0.8 - c.totalFuel);
    expect(c.legs[1]!.eteCumulative).toBeCloseTo(c.totalTime);
  });
  it('matches the spreadsheet for the first leg', () => {
    const leg = compute(navlog(), aircraft).legs[0]!;
    expect(Math.round(leg.tc)).toBeGreaterThan(280);
    expect(Math.round(leg.tc)).toBeLessThan(300);
    expect(leg.weather.qnh).toBe(1013);
    expect(leg.weather.windDir).toBeGreaterThan(50); // between the 060 at LECN and the 050 at Lucena
    expect(leg.weather.windDir).toBeLessThan(60);
    expect(leg.weather.temp).toBeCloseTo(17 - (500 * 1.98) / 1000, 1); // sample at 2000 ft, leg mean 2500 ft
    expect(leg.variation).toBeCloseTo(-1.5, 0); // 1.5° E applied as −E
    expect(leg.cas).toBeGreaterThan(80);
    expect(leg.cas).toBeLessThan(100);
    expect(leg.tas).toBeGreaterThan(leg.cas);
    expect(leg.wca).toBeGreaterThan(0); // wind from the right
  });
  it('honours CAS, variation and fuel flow overrides', () => {
    const n = navlog();
    n.waypoints[0]!.casOverride = 80;
    n.waypoints[0]!.variationOverride = -3;
    n.waypoints[0]!.fuelFlowOverride = 18;
    const c = compute(n, aircraft);
    const leg = c.legs[0]!;
    expect(leg.cas).toBe(80);
    expect(leg.variation).toBe(3);
    expect(leg.fuelFlow).toBe(18);
    expect(leg.fuel).toBeCloseTo((leg.ete / 60) * 18);
    expect(c.legs[1]!.fuelFlow).toBe(12);
    expect(c.totalFuel).toBeCloseTo(leg.fuel + c.legs[1]!.fuel);
  });
  it('builds the fuel plan like the spreadsheet', () => {
    const c = compute(navlog(), aircraft);
    expect(c.fuel.reserve).toBeCloseTo(6);
    expect(c.fuel.contingency).toBeCloseTo(Math.max(1, 0.05 * c.fuel.trip));
    expect(c.fuel.required).toBeCloseTo(
      0.8 + c.fuel.trip + c.fuel.contingency + 1.7 + 6 + c.extra.fuel,
    );
    expect(c.fuel.margin).toBeCloseTo(48 - c.fuel.required);
    expect(c.extra.distance).toBe(3);
    expect(c.grandTotal.distance).toBeCloseTo(c.totalDistance + 3);
  });
  it('flies inherited altitudes', () => {
    const n = navlog();
    n.waypoints[1]!.altitude = null;
    n.waypoints[2]!.altitude = null;
    let c = compute(n, aircraft);
    expect(c.legs.map((l) => [l.altitudeFrom, l.altitudeTo])).toEqual([
      [2000, 2000],
      [2000, 2000],
    ]);
    n.waypoints[0]!.altitude = 3500;
    c = compute(n, aircraft);
    expect(c.legs.map((l) => [l.altitudeFrom, l.altitudeTo])).toEqual([
      [3500, 3500],
      [3500, 3500],
    ]);
  });
  it('works without an aircraft and with fewer than two waypoints', () => {
    const n = navlog();
    n.waypoints = n.waypoints.slice(0, 1);
    const c = compute(n, undefined);
    expect(c.legs).toEqual([]);
    expect(c.totalDistance).toBe(0);
    expect(c.fuel.required).toBeCloseTo(0.8 + 1.7);
  });
});

describe('derivedCas', () => {
  it('uses climb CAS while climbing and cruise CAS otherwise', () => {
    expect(derivedCas(aircraft, 9, 3000, 3000)).toBe(100);
    expect(derivedCas(aircraft, 9, 4500, 3000)).toBe(100);
    // 1500 ft at 500 fpm = 3 min at 80 kt = 4 NM of 9 NM
    expect(derivedCas(aircraft, 9, 3000, 4500)).toBeCloseTo((4 * 80 + 5 * 100) / 9);
    expect(derivedCas(aircraft, 1, 0, 5000)).toBe(80);
  });
});

describe('formatting', () => {
  it('formats minutes, headings and signed values', () => {
    expect(formatMinutes(60.8)).toBe('1:01');
    expect(formatMinutes(0)).toBe('0:00');
    expect(fmtHeading(359.6)).toBe('000');
    expect(fmtHeading(5)).toBe('005');
    expect(fmtSigned(-0.4)).toBe('+0');
    expect(fmtSigned(4.6)).toBe('+5');
    expect(fmtSigned(-3)).toBe('-3');
  });
});
