// Airspeed and wind-triangle computations. Speeds in knots, altitudes in feet,
// temperatures in °C, pressures in hPa, angles in degrees.

import { norm180, norm360, toDeg, toRad } from './geo';

export const ISA_PRESSURE = 1013.25;
export const ISA_TEMP_SEA_LEVEL = 15;
/** ISA temperature lapse, °C per foot. */
export const ISA_LAPSE = 1.98 / 1000;

/** ISA temperature at an altitude. */
export const isaTemp = (altitudeFt: number) => ISA_TEMP_SEA_LEVEL - ISA_LAPSE * altitudeFt;

/** Pressure altitude from indicated altitude and QNH, about 27 ft per hPa near sea level. */
export const pressureAltitude = (altitudeFt: number, qnh: number) =>
  altitudeFt + (ISA_PRESSURE - qnh) * 27;

/** Ratio of ambient pressure to sea-level standard pressure at a pressure altitude. */
export const pressureRatio = (pressureAltFt: number) => (1 - 6.8756e-6 * pressureAltFt) ** 5.2559;

/** Air density ratio σ from pressure altitude and outside air temperature. */
export function densityRatio(pressureAltFt: number, oatC: number): number {
  return pressureRatio(pressureAltFt) / ((oatC + 273.15) / (ISA_TEMP_SEA_LEVEL + 273.15));
}

/** True airspeed from calibrated airspeed (low-speed approximation, TAS = CAS / √σ). */
export function trueAirspeed(cas: number, pressureAltFt: number, oatC: number): number {
  return cas / Math.sqrt(densityRatio(pressureAltFt, oatC));
}

export interface WindTriangle {
  /** Wind correction angle, negative = left, positive = right. */
  wca: number;
  /** True heading. */
  th: number;
  /** Ground speed. */
  gs: number;
}

/**
 * Solves the wind triangle for a true course. Wind direction is where the wind
 * blows from. Returns the wind correction angle, true heading and ground speed.
 */
export function windTriangle(
  tc: number,
  tas: number,
  windDir: number,
  windSpeed: number,
): WindTriangle {
  if (tas <= 0) return { wca: 0, th: norm360(tc), gs: 0 };
  const s = (windSpeed / tas) * Math.sin(toRad(windDir - tc));
  const wca = toDeg(Math.asin(Math.max(-1, Math.min(1, s))));
  const th = norm360(tc + wca);
  const gs = Math.sqrt(
    Math.max(0, tas ** 2 + windSpeed ** 2 - 2 * tas * windSpeed * Math.cos(toRad(th - windDir))),
  );
  return { wca: norm180(wca), th, gs };
}
