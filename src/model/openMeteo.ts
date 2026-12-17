// The weather forecast from Open-Meteo: which hours and levels are requested for the waypoints
// of a navlog, how the answer becomes a `Forecast`, and when a stored forecast is stale.
//
// The request and the parsing are pure, so that they can be tested; `fetchForecast` does the
// network. The positions, altitudes and date of the waypoints are all that is sent.

import { dateMs, HOUR_MS, isoDate, profileAt, type ProfileLevel } from '../nav/forecast';
import type { Forecast, ForecastPoint, ForecastValues, Navlog } from './types';
import { effectiveAltitudes } from './waypoints';

/** The localStorage key of the opt-out; `'0'` turns the automatic forecast off. */
export const FORECAST_KEY = 'navlog.forecast';
export const readForecastEnabled = () => localStorage.getItem(FORECAST_KEY) !== '0';
export const storeForecastEnabled = (on: boolean) =>
  on ? localStorage.removeItem(FORECAST_KEY) : localStorage.setItem(FORECAST_KEY, '0');

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

/** The pressure levels asked for, hPa: from the ground up to about 18 000 ft. */
export const LEVELS = [1000, 975, 950, 925, 900, 850, 800, 700, 600, 500];

/** A forecast is fetched again when it is older than this. */
export const MAX_AGE_MS = HOUR_MS;

/** A waypoint as the forecast is requested for it. */
export interface ForecastInput {
  waypointId: string;
  lat: number;
  lon: number;
  altitude: number;
}

/** The waypoints with their effective altitudes, as the forecast is fetched for them. */
export function forecastInputs(navlog: Navlog): ForecastInput[] {
  const altitudes = effectiveAltitudes(navlog.waypoints);
  return navlog.waypoints.map((wp, i) => ({
    waypointId: wp.id,
    lat: wp.lat,
    lon: wp.lon,
    altitude: altitudes[i]!,
  }));
}

/** Whether a stored point was fetched for this waypoint as it is now. */
export const pointMatches = (p: ForecastPoint, input: ForecastInput) =>
  p.waypointId === input.waypointId &&
  p.lat === input.lat &&
  p.lon === input.lon &&
  p.altitude === input.altitude;

/** Whether a forecast was fetched for the navlog as it is now: the same date, every waypoint where it is. */
export function forecastMatches(forecast: Forecast, navlog: Navlog): boolean {
  if (forecast.date !== navlog.date) return false;
  return forecastInputs(navlog).every((input) =>
    forecast.points.some((p) => pointMatches(p, input)),
  );
}

/** The forecast point of a waypoint, if the forecast holds one fetched for it as it is now. */
export function forecastPoint(
  forecast: Forecast | null,
  navlog: Navlog,
  input: ForecastInput,
): ForecastPoint | undefined {
  if (!forecast || forecast.date !== navlog.date) return undefined;
  return forecast.points.find((p) => pointMatches(p, input));
}

const HOURLY = [
  'temperature_2m',
  'wind_speed_10m',
  'wind_direction_10m',
  'pressure_msl',
  ...LEVELS.flatMap((l) => [
    `temperature_${l}hPa`,
    `wind_speed_${l}hPa`,
    `wind_direction_${l}hPa`,
    `geopotential_height_${l}hPa`,
  ]),
];

/** The request for the given points: the hours of the date and of the day after, UTC, wind in knots. */
export function forecastUrl(points: { lat: number; lon: number }[], date: string): string {
  const day = dateMs(date);
  if (day === null) throw new Error('The flight has no date');
  const params = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(','),
    longitude: points.map((p) => p.lon.toFixed(4)).join(','),
    hourly: HOURLY.join(','),
    wind_speed_unit: 'kn',
    timezone: 'UTC',
    start_date: date,
    end_date: isoDate(day + 24 * HOUR_MS),
  });
  return `${OPEN_METEO_URL}?${params}`;
}

/** One location of the answer, the parts read here. */
interface Location {
  elevation?: number;
  hourly?: Record<string, unknown>;
}

/** A series of the answer; `at` checks each value, so anything else in it does no harm. */
const numbers = (loc: Location, name: string): (number | null)[] => {
  const v = loc.hourly?.[name];
  return Array.isArray(v) ? (v as (number | null)[]) : [];
};
const at = (xs: (number | null)[], i: number): number | undefined => {
  const x = xs[i];
  return typeof x === 'number' && Number.isFinite(x) ? x : undefined;
};

/** The wind, temperature and QNH of one hour at the altitude, from the levels the model gives; null where something is missing. */
function hourValues(loc: Location, i: number, altitudeFt: number): ForecastValues | null {
  const qnh = at(numbers(loc, 'pressure_msl'), i);
  const t2 = at(numbers(loc, 'temperature_2m'), i);
  const s10 = at(numbers(loc, 'wind_speed_10m'), i);
  const d10 = at(numbers(loc, 'wind_direction_10m'), i);
  const ground = loc.elevation ?? 0;
  const levels: ProfileLevel[] = [];
  if (t2 !== undefined && s10 !== undefined && d10 !== undefined)
    levels.push({ heightM: ground + 10, windDir: d10, windSpeed: s10, temp: t2 });
  for (const l of LEVELS) {
    const h = at(numbers(loc, `geopotential_height_${l}hPa`), i);
    const temp = at(numbers(loc, `temperature_${l}hPa`), i);
    const speed = at(numbers(loc, `wind_speed_${l}hPa`), i);
    const dir = at(numbers(loc, `wind_direction_${l}hPa`), i);
    // A level below the ground is extrapolated by the model and says nothing about the air.
    if (h === undefined || temp === undefined || speed === undefined || dir === undefined) continue;
    if (h <= ground) continue;
    levels.push({ heightM: h, windDir: dir, windSpeed: speed, temp });
  }
  const p = profileAt(levels, altitudeFt);
  if (!p || qnh === undefined) return null;
  return {
    windDir: Math.round(p.windDir) % 360,
    windSpeed: Math.round(p.windSpeed * 10) / 10,
    temp: Math.round(p.temp * 10) / 10,
    qnh: Math.round(qnh * 10) / 10,
  };
}

/**
 * Turns the answer of Open-Meteo for the given inputs into a forecast: one point per input with
 * the values at its altitude for every hour of the series. Throws when the answer is not for
 * these inputs.
 */
export function parseForecast(
  body: unknown,
  inputs: ForecastInput[],
  date: string,
  fetchedAt = new Date().toISOString(),
): Forecast {
  const locations = (Array.isArray(body) ? body : body ? [body] : []) as Location[];
  if (locations.length !== inputs.length)
    throw new Error(`Expected ${inputs.length} locations, got ${locations.length}`);
  const times = locations[0]?.hourly?.time;
  const first: unknown = Array.isArray(times) ? times[0] : undefined;
  if (typeof first !== 'string') throw new Error('The answer has no hours');
  const start = Date.parse(`${first}Z`);
  if (Number.isNaN(start)) throw new Error(`Unreadable hour ${first}`);
  const points: ForecastPoint[] = inputs.map((input, k) => {
    const loc = locations[k]!;
    const time = loc.hourly?.time;
    const n = Array.isArray(time) ? time.length : 0;
    return {
      ...input,
      hours: Array.from({ length: n }, (_, i) => hourValues(loc, i, input.altitude)),
    };
  });
  return { source: 'open-meteo', fetchedAt, date, start: new Date(start).toISOString(), points };
}

/** A request without an answer is given up after this long. */
export const FETCH_TIMEOUT_MS = 20_000;

/** Why a fetch failed, and whether the same request can succeed later. */
export class ForecastError extends Error {
  constructor(
    message: string,
    /** False for a request Open-Meteo refuses or answers with something unreadable. */
    readonly retryable: boolean,
    /** How long Open-Meteo asks to wait, when it says so. */
    readonly retryAfterMs?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000];

/** How long to wait before the next try after this many failures in a row. */
export function retryDelayMs(failures: number, retryAfterMs?: number): number {
  const backoff = RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length) - 1]!;
  // One second more than asked for: the limit of Open-Meteo resets on the full second.
  return retryAfterMs === undefined ? backoff : Math.max(backoff, retryAfterMs + 1000);
}

/**
 * Fetches the forecast for the inputs on the date. Throws a `ForecastError` with a readable
 * message when it cannot, and the reason of the signal when that aborts it.
 */
export async function fetchForecast(
  inputs: ForecastInput[],
  date: string,
  signal?: AbortSignal,
): Promise<Forecast> {
  const url = forecastUrl(inputs, date);
  const request = new AbortController();
  const abort = () => request.abort(signal?.reason);
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(
    () => request.abort(new ForecastError('Open-Meteo did not answer', true)),
    FETCH_TIMEOUT_MS,
  );
  try {
    const response = await fetch(url, { signal: request.signal });
    const body: unknown = await response.json().catch(() => null);
    if (request.signal.aborted) throw request.signal.reason;
    if (!response.ok) {
      const reason =
        body && typeof body === 'object' && 'reason' in body && typeof body.reason === 'string'
          ? body.reason
          : `Open-Meteo answered ${response.status}`;
      const seconds = Number(response.headers.get('Retry-After') ?? NaN);
      throw new ForecastError(
        reason,
        response.status === 429 || response.status >= 500,
        Number.isFinite(seconds) ? seconds * 1000 : undefined,
      );
    }
    try {
      return parseForecast(body, inputs, date);
    } catch (e) {
      throw new ForecastError(e instanceof Error ? e.message : String(e), false, undefined, {
        cause: e,
      });
    }
  } catch (e) {
    if (e instanceof ForecastError || signal?.aborted) throw e;
    throw new ForecastError('No connection to Open-Meteo', true, undefined, { cause: e });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

/** Resolves after the time; rejects with the reason of the signal when that aborts first. */
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal!.reason as Error);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', abort, { once: true });
  });

/**
 * Fetches the forecast and, when that fails for a reason that can pass (no connection, no answer,
 * too many requests, a server error), tries again after a growing pause until it has it or the
 * signal aborts. `onFailure` gets the message of each failed try that another one follows.
 */
export async function fetchForecastRetrying(
  inputs: ForecastInput[],
  date: string,
  signal: AbortSignal | undefined,
  onFailure: (message: string) => void,
): Promise<Forecast> {
  for (let failures = 1; ; failures++) {
    try {
      return await fetchForecast(inputs, date, signal);
    } catch (e) {
      if (!(e instanceof ForecastError) || !e.retryable) throw e;
      onFailure(e.message);
      await sleep(retryDelayMs(failures, e.retryAfterMs), signal);
    }
  }
}
