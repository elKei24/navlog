// Climbs and descents. Altitudes in feet, rates in ft/min, times in minutes.

/** Vertical speed needed to change the altitude by `change` ft within `minutes`, unsigned. Infinity when there is no time for it. */
export function requiredRate(change: number, minutes: number): number {
  const ft = Math.abs(change);
  if (ft === 0) return 0;
  return minutes > 0 ? ft / minutes : Infinity;
}

/** Minutes it takes to change the altitude by `change` ft at `rate`. Infinity without a rate. */
export function changeTime(change: number, rate: number): number {
  const ft = Math.abs(change);
  if (ft === 0) return 0;
  return rate > 0 ? ft / rate : Infinity;
}
