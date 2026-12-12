// Magnetic variation from the World Magnetic Model.

import { model } from 'geomagnetism';
import type { LatLon } from './geo';

const cache = new Map<string, ReturnType<typeof model>>();

/**
 * Magnetic variation in degrees at a point and date. Positive = east.
 * On the navlog it is applied as "−E / +W", so MH = TH − variation.
 */
export function magneticVariation(point: LatLon, date: Date): number {
  const key = date.toISOString().slice(0, 10);
  let m = cache.get(key);
  if (!m) {
    m = model(date, { allowOutOfBoundsModel: true });
    cache.set(key, m);
  }
  return m.point([point.lat, point.lon]).decl;
}
