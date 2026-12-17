import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FT_PER_M } from '../nav/forecast';
import { newNavlog, newWaypoint } from './factory';
import {
  FETCH_TIMEOUT_MS,
  fetchForecast,
  fetchForecastRetrying,
  ForecastError,
  forecastInputs,
  forecastMatches,
  forecastPoint,
  forecastUrl,
  LEVELS,
  parseForecast,
  retryDelayMs,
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

describe('fetching', () => {
  const date = '2026-04-18';
  const good = () => Response.json([location(0, 2), location(0, 2)]);
  const limited = () =>
    Response.json(
      { error: true, reason: 'Minutely API request limit exceeded.' },
      { status: 429, headers: { 'Retry-After': '8' } },
    );
  /** A request that gets no answer: it ends only when it is aborted, as in a browser. */
  const silent = (_url: string, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason as Error));
    });
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const failure = (p: Promise<unknown>) =>
    p.then(
      () => expect.unreachable('the fetch should fail'),
      (e: unknown) => e as ForecastError,
    );

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('gives the forecast of a good answer', async () => {
    fetchMock.mockResolvedValue(good());
    const f = await fetchForecast(inputs, date);
    expect(f.points.map((p) => p.waypointId)).toEqual(['a', 'b']);
  });

  it('says when to ask again after a 429', async () => {
    fetchMock.mockResolvedValue(limited());
    const e = await failure(fetchForecast(inputs, date));
    expect(e).toBeInstanceOf(ForecastError);
    expect(e.message).toBe('Minutely API request limit exceeded.');
    expect(e.retryable).toBe(true);
    expect(e.retryAfterMs).toBe(8000);
  });

  it('takes a server error and a lost connection as passing, a refused request as final', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
    expect(await failure(fetchForecast(inputs, date))).toMatchObject({
      message: 'Open-Meteo answered 503',
      retryable: true,
    });
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await failure(fetchForecast(inputs, date))).toMatchObject({
      message: 'No connection to Open-Meteo',
      retryable: true,
    });
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: true, reason: 'The date is out of range' }, { status: 400 }),
    );
    expect(await failure(fetchForecast(inputs, date))).toMatchObject({
      message: 'The date is out of range',
      retryable: false,
    });
    fetchMock.mockResolvedValueOnce(Response.json([location(0, 2)]));
    expect(await failure(fetchForecast(inputs, date))).toMatchObject({ retryable: false });
  });

  it('gives up on a request without an answer', async () => {
    fetchMock.mockImplementation(silent);
    const e = failure(fetchForecast(inputs, date));
    await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS);
    expect(await e).toMatchObject({ message: 'Open-Meteo did not answer', retryable: true });
    expect(fetchMock.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  });

  it('passes an abort on as it is', async () => {
    fetchMock.mockImplementation(silent);
    const controller = new AbortController();
    const e = failure(fetchForecast(inputs, date, controller.signal));
    controller.abort();
    expect(await e).not.toBeInstanceOf(ForecastError);
  });

  it('waits longer after each failure, and at least as long as the server asks', () => {
    expect(retryDelayMs(1)).toBe(5_000);
    expect(retryDelayMs(2)).toBe(15_000);
    expect(retryDelayMs(3)).toBe(60_000);
    expect(retryDelayMs(4)).toBe(300_000);
    expect(retryDelayMs(20)).toBe(300_000);
    expect(retryDelayMs(1, 8_000)).toBe(9_000);
    expect(retryDelayMs(1, 1_000)).toBe(5_000);
    expect(retryDelayMs(1, 3_600_000)).toBe(3_601_000);
  });

  it('asks again after a 429 until the forecast is there', async () => {
    fetchMock.mockResolvedValueOnce(limited()).mockImplementationOnce(silent);
    fetchMock.mockResolvedValueOnce(good());
    const failures: string[] = [];
    const result = fetchForecastRetrying(inputs, date, undefined, (m) => failures.push(m));
    await vi.advanceTimersByTimeAsync(8_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(failures).toEqual(['Minutely API request limit exceeded.']);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + retryDelayMs(2));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(failures).toEqual(['Minutely API request limit exceeded.', 'Open-Meteo did not answer']);
    expect((await result).points).toHaveLength(2);
  });

  it('does not repeat a request that was refused', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ reason: 'The date is out of range' }, { status: 400 }),
    );
    const onFailure = vi.fn();
    const e = await failure(fetchForecastRetrying(inputs, date, undefined, onFailure));
    expect(e.message).toBe('The date is out of range');
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('stops asking when it is aborted while it waits', async () => {
    fetchMock.mockResolvedValue(limited());
    const controller = new AbortController();
    const e = failure(fetchForecastRetrying(inputs, date, controller.signal, () => {}));
    await vi.advanceTimersByTimeAsync(1_000);
    controller.abort();
    expect(await e).not.toBeInstanceOf(ForecastError);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
