// Interpolation of forecast data: a vertical profile at an altitude, an hourly series at a time,
// and the clock arithmetic of the estimated time of departure.

import { norm360, toDeg, toRad } from './geo';

export const FT_PER_M = 1 / 0.3048;

/** The wind and temperature a model gives at one height. */
export interface ProfileLevel {
  /** Height above mean sea level, m. */
  heightM: number;
  /** Degrees true, where the wind comes from. */
  windDir: number;
  windSpeed: number;
  /** °C */
  temp: number;
}

export interface ProfileValues {
  windDir: number;
  windSpeed: number;
  temp: number;
}

const toVector = (dir: number, speed: number) => ({
  u: -speed * Math.sin(toRad(dir)),
  v: -speed * Math.cos(toRad(dir)),
});

/** Wind as a vector between two levels; the direction of `a` when the result is calm. */
function mixWind(
  a: ProfileValues,
  b: ProfileValues,
  f: number,
): Pick<ProfileValues, 'windDir' | 'windSpeed'> {
  const va = toVector(a.windDir, a.windSpeed);
  const vb = toVector(b.windDir, b.windSpeed);
  const u = va.u + f * (vb.u - va.u);
  const v = va.v + f * (vb.v - va.v);
  const speed = Math.hypot(u, v);
  return {
    windDir: speed < 1e-9 ? a.windDir : norm360(toDeg(Math.atan2(-u, -v))),
    windSpeed: speed,
  };
}

/**
 * The wind and temperature at an altitude, interpolated linearly in height between the two
 * levels around it, the wind as a vector. Below the lowest level and above the highest the
 * nearest level is used. Undefined without levels.
 */
export function profileAt(levels: ProfileLevel[], altitudeFt: number): ProfileValues | undefined {
  if (levels.length === 0) return undefined;
  const sorted = [...levels].sort((a, b) => a.heightM - b.heightM);
  const h = altitudeFt / FT_PER_M;
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  if (h <= first.heightM) return pick(first);
  if (h >= last.heightM) return pick(last);
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]!;
    const b = sorted[i]!;
    if (h <= b.heightM) {
      const f = b.heightM === a.heightM ? 1 : (h - a.heightM) / (b.heightM - a.heightM);
      return { ...mixWind(a, b, f), temp: a.temp + f * (b.temp - a.temp) };
    }
  }
  return pick(last);
}

const pick = ({ windDir, windSpeed, temp }: ProfileValues): ProfileValues => ({
  windDir,
  windSpeed,
  temp,
});

export interface HourValues extends ProfileValues {
  qnh: number;
}

export const HOUR_MS = 3_600_000;

/**
 * The values at a time from an hourly series that starts at `startMs`, interpolated linearly
 * between the two hours around it, the wind as a vector. Undefined outside the series, or where
 * one of the two hours has no values.
 */
export function seriesAt(
  hours: (HourValues | null)[],
  startMs: number,
  timeMs: number,
): HourValues | undefined {
  const x = (timeMs - startMs) / HOUR_MS;
  if (!(x >= 0) || x > hours.length - 1) return undefined;
  const i = Math.min(Math.floor(x), hours.length - 1);
  const a = hours[i];
  if (!a) return undefined;
  const f = x - i;
  if (f < 1e-9) return { ...a };
  const b = hours[i + 1];
  if (!b) return undefined;
  return {
    ...mixWind(a, b, f),
    temp: a.temp + f * (b.temp - a.temp),
    qnh: a.qnh + f * (b.qnh - a.qnh),
  };
}

/** Minutes after midnight of a time typed as HH:MM, or null for anything else. */
export function parseTime(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Midnight UTC of a date, YYYY-MM-DD, in ms since the epoch; null for a date that is not one. */
export function dateMs(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const ms = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

/** The departure as ms since the epoch from the date and the ETD (UTC, HH:MM), or null without either. */
export function departureMs(date: string, etd: string): number | null {
  const day = dateMs(date);
  const minutes = parseTime(etd);
  if (day === null || minutes === null) return null;
  return day + minutes * 60_000;
}

/** The date, YYYY-MM-DD, of a time in UTC. */
export const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** HH:MM in UTC of a time. */
export const utcClock = (ms: number) => new Date(ms).toISOString().slice(11, 16);
