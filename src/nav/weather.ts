// Interpolation of weather entries along a route.

import { ISA_LAPSE } from './air';
import { norm360, toDeg, toRad } from './geo';

export interface Weather {
  /** Wind direction in degrees true, where the wind comes from. */
  windDir: number;
  windSpeed: number;
  /** Outside air temperature in °C. */
  temp: number;
  qnh: number;
}

/** A weather observation at a position along the route, each value optional. */
export interface WeatherSample {
  /** Distance from the start of the route, NM. */
  at: number;
  /** Altitude of the sample, used to adjust temperatures with the ISA lapse rate. */
  altitude: number;
  wind?: { dir: number; speed: number };
  temp?: number;
  qnh?: number;
}

/** A value that is known at some distances and is interpolated between them, held constant beyond the ends. */
function interpolateScalar(
  points: { at: number; value: number }[],
  at: number,
): number | undefined {
  if (points.length === 0) return undefined;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (at <= first.at) return first.value;
  if (at >= last.at) return last.value;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (at <= b.at) {
      const f = b.at === a.at ? 1 : (at - a.at) / (b.at - a.at);
      return a.value + f * (b.value - a.value);
    }
  }
  return last.value;
}

/**
 * Weather at a distance along the route and at an altitude. Wind is
 * interpolated as a vector, temperature is reduced to sea level with the ISA
 * lapse rate before interpolating and then brought back to the requested
 * altitude. Beyond the first and last sample the nearest value is used.
 * Missing values fall back to `fallback`.
 */
export function weatherAt(
  samples: WeatherSample[],
  at: number,
  altitude: number,
  fallback: Weather,
): Weather {
  const sorted = [...samples].sort((a, b) => a.at - b.at);
  const winds = sorted.filter((s) => s.wind);
  const u = interpolateScalar(
    winds.map((s) => ({ at: s.at, value: -s.wind!.speed * Math.sin(toRad(s.wind!.dir)) })),
    at,
  );
  const v = interpolateScalar(
    winds.map((s) => ({ at: s.at, value: -s.wind!.speed * Math.cos(toRad(s.wind!.dir)) })),
    at,
  );
  let windDir = fallback.windDir;
  let windSpeed = fallback.windSpeed;
  if (u !== undefined && v !== undefined) {
    windSpeed = Math.hypot(u, v);
    windDir = windSpeed < 1e-9 ? winds[0]!.wind!.dir : norm360(toDeg(Math.atan2(-u, -v)));
  }
  const seaLevelTemp = interpolateScalar(
    sorted
      .filter((s) => s.temp !== undefined)
      .map((s) => ({ at: s.at, value: s.temp! + ISA_LAPSE * s.altitude })),
    at,
  );
  const temp = seaLevelTemp === undefined ? fallback.temp : seaLevelTemp - ISA_LAPSE * altitude;
  const qnh =
    interpolateScalar(
      sorted.filter((s) => s.qnh !== undefined).map((s) => ({ at: s.at, value: s.qnh! })),
      at,
    ) ?? fallback.qnh;
  return { windDir, windSpeed, temp, qnh };
}
