import { describe, expect, it } from 'vitest';
import { FT_PER_M } from '../nav/forecast';
import { newNavlog, newWaypoint } from './factory';
import {
  forecastInputs,
  forecastMatches,
  forecastPoint,
  forecastUrl,
  LEVELS,
  parseForecast,
} from './openMeteo';

const inputs = [
  { waypointId: 'a', lat: 40.2123, lon: 0.0697, altitude: 2000 },
  { waypointId: 'b', lat: 39.4893, lon: -0.4816, altitude: 4500 },
];

/** An answer of Open-Meteo for one location with two hours, every level on the same wind. */
function location(
  elevation: number,
  hours: number,
  overrides: Record<string, (number | null)[]> = {},
) {
  const series = (x: number | null) => Array.from({ length: hours }, () => x);
  const hourly: Record<string, (number | null)[] | string[]> = {
    time: Array.from({ length: hours }, (_, i) => `2026-04-18T${String(i).padStart(2, '0')}:00`),
    temperature_2m: series(20),
    wind_speed_10m: series(5),
    wind_direction_10m: series(90),
    pressure_msl: series(1015.4),
  };
  for (const l of LEVELS) {
    // Heights roughly as in the standard atmosphere: 1000 hPa at 110 m, 500 hPa at 5570 m.
    const h = Math.round(((1013 - l) / 513) ** 0.9 * 5570);
    hourly[`geopotential_height_${l}hPa`] = series(h);
    hourly[`temperature_${l}hPa`] = series(Math.round(15 - h / 150));
    hourly[`wind_speed_${l}hPa`] = series(10 + Math.round(h / 100));
    hourly[`wind_direction_${l}hPa`] = series(270);
  }
  return { elevation, hourly: { ...hourly, ...overrides } };
}

describe('forecastUrl', () => {
  it('asks for the waypoints, the levels, the date and the day after, in UTC and knots', () => {
    const url = new URL(forecastUrl(inputs, '2026-04-18'));
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('40.2123,39.4893');
    expect(url.searchParams.get('longitude')).toBe('0.0697,-0.4816');
    expect(url.searchParams.get('start_date')).toBe('2026-04-18');
    expect(url.searchParams.get('end_date')).toBe('2026-04-19');
    expect(url.searchParams.get('timezone')).toBe('UTC');
    expect(url.searchParams.get('wind_speed_unit')).toBe('kn');
    const hourly = url.searchParams.get('hourly')!.split(',');
    expect(hourly).toContain('pressure_msl');
    expect(hourly).toContain('wind_speed_850hPa');
    expect(hourly).toContain('geopotential_height_500hPa');
  });
  it('crosses the end of the year', () => {
    expect(new URL(forecastUrl(inputs, '2026-12-31')).searchParams.get('end_date')).toBe(
      '2027-01-01',
    );
  });
  it('refuses a navlog without a date', () => {
    expect(() => forecastUrl(inputs, '')).toThrow();
  });
});

describe('parseForecast', () => {
  it('gives one point per waypoint with the values at its altitude, hour by hour', () => {
    const f = parseForecast([location(300, 2), location(0, 2)], inputs, '2026-04-18', 'now');
    expect(f.source).toBe('open-meteo');
    expect(f.fetchedAt).toBe('now');
    expect(f.date).toBe('2026-04-18');
    expect(f.start).toBe('2026-04-18T00:00:00.000Z');
    expect(f.points.map((p) => p.waypointId)).toEqual(['a', 'b']);
    expect(f.points[0]!.hours).toHaveLength(2);
    const h = f.points[0]!.hours[0]!;
    expect(h.qnh).toBe(1015.4);
    expect(h.windDir).toBe(270);
    // 2000 ft is between the 950 and 925 hPa levels of the fake profile.
    expect(h.windSpeed).toBeGreaterThan(10);
    expect(h.windSpeed).toBeLessThan(20);
    expect(h.temp).toBeLessThan(15);
  });
  it('takes a single location as an object', () => {
    const f = parseForecast(location(0, 1), inputs.slice(0, 1), '2026-04-18');
    expect(f.points).toHaveLength(1);
  });
  it('reads the surface wind near the ground and leaves out levels below it', () => {
    // The ground at 600 m is above the 1000 and 975 hPa levels; at 10 m above it the surface wind counts.
    const f = parseForecast(
      [location(600, 1)],
      [{ waypointId: 'a', lat: 0, lon: 0, altitude: Math.round(605 * FT_PER_M) }],
      '2026-04-18',
    );
    const h = f.points[0]!.hours[0]!;
    expect(h.windSpeed).toBe(5);
    expect(h.windDir).toBe(90);
    expect(h.temp).toBe(20);
  });
  it('marks hours without data as null', () => {
    const f = parseForecast(
      [location(0, 2, { pressure_msl: [1013, null] })],
      inputs.slice(0, 1),
      '2026-04-18',
    );
    expect(f.points[0]!.hours[0]).not.toBeNull();
    expect(f.points[0]!.hours[1]).toBeNull();
  });
  it('refuses an answer for another number of locations or without hours', () => {
    expect(() => parseForecast([location(0, 1)], inputs, '2026-04-18')).toThrow(/locations/);
    expect(() => parseForecast([], [], '2026-04-18')).toThrow(/hours/);
    expect(() => parseForecast(null, [], '2026-04-18')).toThrow();
  });
});

describe('a stored forecast', () => {
  const navlog = () =>
    newNavlog({
      date: '2026-04-18',
      waypoints: [
        newWaypoint({ id: 'a', lat: 40.2123, lon: 0.0697, altitude: 2000 }),
        newWaypoint({ id: 'b', lat: 39.4893, lon: -0.4816, altitude: null }),
      ],
    });
  const forecast = () =>
    parseForecast(
      [location(0, 1), location(0, 1)],
      [
        { waypointId: 'a', lat: 40.2123, lon: 0.0697, altitude: 2000 },
        { waypointId: 'b', lat: 39.4893, lon: -0.4816, altitude: 2000 },
      ],
      '2026-04-18',
    );
  it('is fetched for the effective altitudes', () => {
    expect(forecastInputs(navlog()).map((i) => i.altitude)).toEqual([2000, 2000]);
  });
  it('matches the navlog it was fetched for', () => {
    expect(forecastMatches(forecast(), navlog())).toBe(true);
  });
  it('is stale when the date, a position or an altitude changed, or a waypoint was added', () => {
    expect(forecastMatches(forecast(), { ...navlog(), date: '2026-04-19' })).toBe(false);
    const n = navlog();
    n.waypoints[1] = { ...n.waypoints[1]!, lon: -0.5 };
    expect(forecastMatches(forecast(), n)).toBe(false);
    const m = navlog();
    m.waypoints[0] = { ...m.waypoints[0]!, altitude: 3000 };
    expect(forecastMatches(forecast(), m)).toBe(false);
    const o = navlog();
    o.waypoints.push(newWaypoint({ id: 'c' }));
    expect(forecastMatches(forecast(), o)).toBe(false);
  });
  it('still matches when a waypoint was removed or the route reordered', () => {
    const n = navlog();
    // Reversed with the altitudes made explicit; an inherited one would change with the order.
    n.waypoints = n.waypoints.map((w) => ({ ...w, altitude: 2000 })).reverse();
    expect(forecastMatches(forecast(), n)).toBe(true);
    expect(forecastMatches(forecast(), { ...navlog(), waypoints: [navlog().waypoints[0]!] })).toBe(
      true,
    );
  });
  it('gives the point of a waypoint only as fetched for it', () => {
    const n = navlog();
    const [a, b] = forecastInputs(n);
    expect(forecastPoint(forecast(), n, a!)?.waypointId).toBe('a');
    expect(forecastPoint(forecast(), n, { ...b!, altitude: 3000 })).toBeUndefined();
    expect(forecastPoint(null, n, a!)).toBeUndefined();
  });
});
