// Great-circle geometry on a spherical earth. Distances in nautical miles, angles in degrees.

export const EARTH_RADIUS_NM = 3440.065;

export interface LatLon {
  lat: number;
  lon: number;
}

export const toRad = (deg: number) => (deg * Math.PI) / 180;
export const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Normalises an angle to [0, 360). */
export const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

/** Normalises an angle to (-180, 180]. */
export const norm180 = (deg: number) => {
  const d = norm360(deg);
  return d > 180 ? d - 360 : d;
};

/** Haversine distance in NM. */
export function distanceNm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial great-circle bearing from a to b, true, in [0, 360). */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const dLon = toRad(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLon);
  return norm360(toDeg(Math.atan2(y, x)));
}

/** Point at the given fraction (0..1) of the great circle from a to b. */
export function interpolate(a: LatLon, b: LatLon, fraction: number): LatLon {
  const d = distanceNm(a, b) / EARTH_RADIUS_NM;
  if (d < 1e-9) return { ...a };
  const φ1 = toRad(a.lat),
    λ1 = toRad(a.lon),
    φ2 = toRad(b.lat),
    λ2 = toRad(b.lon);
  const A = Math.sin((1 - fraction) * d) / Math.sin(d);
  const B = Math.sin(fraction * d) / Math.sin(d);
  const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
  const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
  const z = A * Math.sin(φ1) + B * Math.sin(φ2);
  return { lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lon: toDeg(Math.atan2(y, x)) };
}

export const midpoint = (a: LatLon, b: LatLon) => interpolate(a, b, 0.5);

/**
 * Rhumb line (constant true course) from a to b: the straight line on the
 * Mercator map. Distance in NM, bearing in [0, 360).
 */
export function rhumbLine(a: LatLon, b: LatLon): { distance: number; bearing: number } {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δφ = φ2 - φ1;
  let Δλ = toRad(b.lon - a.lon);
  if (Math.abs(Δλ) > Math.PI) Δλ -= Math.sign(Δλ) * 2 * Math.PI;
  const Δψ = Math.log(Math.tan(Math.PI / 4 + φ2 / 2) / Math.tan(Math.PI / 4 + φ1 / 2));
  const q = Math.abs(Δψ) > 1e-12 ? Δφ / Δψ : Math.cos(φ1);
  const distance = Math.sqrt(Δφ * Δφ + q * q * Δλ * Δλ) * EARTH_RADIUS_NM;
  const bearing = distance < 1e-9 ? 0 : norm360(toDeg(Math.atan2(Δλ, Δψ)));
  return { distance, bearing };
}

export const rhumbDistanceNm = (a: LatLon, b: LatLon) => rhumbLine(a, b).distance;
export const rhumbBearingDeg = (a: LatLon, b: LatLon) => rhumbLine(a, b).bearing;

/** Midpoint of the rhumb line from a to b. */
export function rhumbMidpoint(a: LatLon, b: LatLon): LatLon {
  const φ1 = toRad(a.lat),
    φ2 = toRad(b.lat);
  const λ1 = toRad(a.lon);
  let λ2 = toRad(b.lon);
  if (Math.abs(λ2 - λ1) > Math.PI) λ2 += Math.sign(λ1 - λ2) * 2 * Math.PI;
  const φm = (φ1 + φ2) / 2;
  const f = (φ: number) => Math.log(Math.tan(Math.PI / 4 + φ / 2));
  const Δψ = f(φ2) - f(φ1);
  const λm =
    Math.abs(Δψ) > 1e-12 ? ((λ2 - λ1) * f(φm) + λ1 * f(φ2) - λ2 * f(φ1)) / Δψ : (λ1 + λ2) / 2;
  return { lat: toDeg(φm), lon: norm180(toDeg(λm)) };
}
