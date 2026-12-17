import { describe, expect, it } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { forecastInputs } from './openMeteo';
import type { Forecast, ForecastValues } from './types';
import {
  altitudeWarning,
  altitudeWarningText,
  compute,
  derivedCas,
  fmtHeading,
  fmtSigned,
  formatMinutes,
} from './compute';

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
  it('holds a single temperature entry along the route, lapsed to the altitude of each leg', () => {
    const n = navlog();
    for (const wp of n.waypoints) wp.weather = {};
    n.waypoints[0]!.altitude = 1000;
    n.waypoints[1]!.altitude = 1000;
    n.waypoints[2]!.altitude = 5000;
    n.waypoints[0]!.weather = { temp: 20 - 1.98 }; // 20 °C at sea level, at 1000 ft
    const c = compute(n, aircraft);
    expect(c.legs[0]!.weather.temp).toBeCloseTo(20 - 1.98); // leg at 1000 ft
    expect(c.legs[1]!.weather.temp).toBeCloseTo(20 - 3 * 1.98); // leg mean 3000 ft
  });
  it('falls back to calm and the standard atmosphere where nothing is entered', () => {
    const n = navlog();
    for (const wp of n.waypoints) wp.weather = {};
    const leg = compute(n, aircraft).legs[1]!;
    expect(leg.weather.windSpeed).toBe(0);
    expect(leg.weather.qnh).toBeCloseTo(1013.25);
    expect(leg.weather.temp).toBeCloseTo(15 - 3 * 1.98); // ISA at the 3000 ft of the leg
    expect(leg.gs).toBeCloseTo(leg.tas);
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

describe('compute with a forecast', () => {
  /** A forecast for the navlog's waypoints: the same values every hour, except where `hour` says otherwise. */
  function forecastFor(
    n: ReturnType<typeof navlog>,
    values: ForecastValues,
    hour?: (h: number) => ForecastValues | null,
  ): Forecast {
    return {
      source: 'open-meteo',
      fetchedAt: '2026-04-11T06:00:00.000Z',
      date: n.date,
      start: '2026-04-11T00:00:00.000Z',
      points: forecastInputs(n).map((input) => ({
        ...input,
        hours: Array.from({ length: 48 }, (_, h) => (hour ? hour(h) : values)),
      })),
    };
  }
  const forecast: ForecastValues = { windDir: 270, windSpeed: 20, temp: 5, qnh: 1000 };
  const bare = () => {
    const n = navlog();
    for (const wp of n.waypoints) wp.weather = {};
    n.etd = '10:00';
    n.forecast = forecastFor(n, forecast);
    return n;
  };

  it('uses the forecast where nothing is entered, and says so', () => {
    const c = compute(bare(), aircraft);
    for (const info of c.waypoints) {
      expect(info.forecast).toEqual(forecast);
      expect(info.source).toEqual({ wind: 'forecast', temp: 'forecast', qnh: 'forecast' });
    }
    expect(c.legs[0]!.weather.windDir).toBeCloseTo(270);
    expect(c.legs[0]!.weather.windSpeed).toBeCloseTo(20);
    expect(c.legs[0]!.weather.qnh).toBeCloseTo(1000);
    // 5 °C at the 2000 ft and 3000 ft waypoints, lapsed to the mean of the leg.
    expect(c.legs[0]!.weather.temp).toBeCloseTo(5, 0);
  });
  it('lets an entered value win over the forecast, field by field', () => {
    const n = bare();
    n.waypoints[0]!.weather = { windDir: 90, windSpeed: 10 };
    n.waypoints[1]!.weather = { windDir: 90, windSpeed: 10 };
    const c = compute(n, aircraft);
    expect(c.waypoints[0]!.source).toEqual({ wind: 'entered', temp: 'forecast', qnh: 'forecast' });
    expect(c.legs[0]!.weather.windDir).toBeCloseTo(90);
    expect(c.legs[0]!.weather.qnh).toBeCloseTo(1000);
  });
  it('plans the time over each waypoint from the ETD and takes the forecast for it', () => {
    const n = bare();
    const later = { ...forecast, windDir: 180 };
    // Westerly until 10:00 UTC, southerly from 11:00 on.
    n.forecast = forecastFor(n, forecast, (h) => (h <= 10 ? forecast : later));
    const c = compute(n, aircraft);
    expect(c.departure).toBe(Date.UTC(2026, 3, 11, 10));
    expect(c.waypoints[0]!.time).toBe(c.departure);
    expect(c.waypoints[1]!.time).toBeCloseTo(c.departure! + c.legs[0]!.ete * 60_000, -3);
    expect(c.waypoints[0]!.forecast!.windDir).toBe(270);
    // The second waypoint is reached a few minutes past ten: the wind has started to turn.
    const dir = c.waypoints[1]!.forecast!.windDir;
    expect(dir).toBeGreaterThan(180);
    expect(dir).toBeLessThan(270);
  });
  it('applies nothing without an ETD, but still gives the times nothing', () => {
    const n = bare();
    n.etd = '';
    const c = compute(n, aircraft);
    expect(c.departure).toBeNull();
    expect(c.waypoints.every((i) => i.forecast === undefined && i.time === null)).toBe(true);
    expect(c.waypoints[0]!.source.wind).toBe('none');
    expect(c.legs[0]!.weather.windSpeed).toBe(0); // calm, the fallback
  });
  it('ignores a forecast fetched for another date or position, or with no values for the hour', () => {
    const n = bare();
    n.forecast = { ...n.forecast!, date: '2026-04-12' };
    expect(compute(n, aircraft).waypoints[0]!.forecast).toBeUndefined();
    const m = bare();
    m.waypoints[0]!.lat += 0.01;
    const c = compute(m, aircraft);
    expect(c.waypoints[0]!.forecast).toBeUndefined();
    expect(c.waypoints[1]!.forecast).toEqual(forecast);
    const o = bare();
    o.forecast = forecastFor(o, forecast, () => null);
    expect(compute(o, aircraft).waypoints[0]!.forecast).toBeUndefined();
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

describe('altitudeWarning', () => {
  const rates = { climbRate: 500, descentRate: 400 };
  it('is silent when the change fits, also exactly', () => {
    expect(altitudeWarning(rates, 3000, 3000, 0, 0)).toBeUndefined();
    expect(altitudeWarning(rates, 1000, 3000, 4, 90)).toBeUndefined();
    expect(altitudeWarning(rates, 3000, 1000, 5, 90)).toBeUndefined();
  });
  it('warns about a climb that takes longer than the leg', () => {
    expect(altitudeWarning(rates, 1000, 3000, 3, 90)).toEqual({
      kind: 'climb',
      change: 2000,
      rate: 500,
      requiredRate: 2000 / 3,
      time: 4,
      distance: 6,
    });
  });
  it('checks a descent against the rate of descent', () => {
    expect(altitudeWarning(rates, 3000, 1000, 4.5, 120)).toMatchObject({
      kind: 'descent',
      rate: 400,
      time: 5,
      distance: 10,
    });
  });
  it('warns about a change on a leg without length', () => {
    expect(altitudeWarning(rates, 1000, 2000, 0, 0)?.requiredRate).toBe(Infinity);
  });
  it('does not check against a rate that is not entered', () => {
    expect(altitudeWarning({ climbRate: 0, descentRate: 0 }, 0, 9000, 1, 90)).toBeUndefined();
  });
});

describe('compute altitude warnings', () => {
  it('flags the leg that is too short for its climb, and only with an aircraft', () => {
    const n = navlog();
    // Leg 1 is about 8 NM; 6000 ft at 500 ft/min takes 12 min.
    n.waypoints[1]!.altitude = 8000;
    n.waypoints[2]!.altitude = 8000;
    const c = compute(n, aircraft);
    expect(c.legs[0]!.altitudeWarning).toMatchObject({ kind: 'climb', change: 6000, time: 12 });
    expect(c.legs[1]!.altitudeWarning).toBeUndefined();
    expect(altitudeWarningText(c.legs[0]!)).toMatch(
      /^Climb of 6000 ft takes 12 min at 500 ft\/min \([\d.]+ NM\), but the leg is only [\d.]+ min \([\d.]+ NM\) long\. It would take \d+ ft\/min\.$/,
    );
    expect(altitudeWarningText(c.legs[1]!)).toBe('');
    expect(compute(n, undefined).legs[0]!.altitudeWarning).toBeUndefined();
  });
  it('is silent on the unchanged route', () => {
    expect(compute(navlog(), aircraft).legs.every((l) => !l.altitudeWarning)).toBe(true);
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
