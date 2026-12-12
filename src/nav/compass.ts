// Compass deviation from a deviation card.

import { norm180, toDeg, toRad } from './geo';

/** Magnetic headings of the deviation card columns: 0, 30, …, 330. */
export const CARD_HEADINGS = Array.from({ length: 12 }, (_, i) => i * 30);

/**
 * A deviation card lists, for each magnetic heading of CARD_HEADINGS, the
 * compass heading to steer. Twelve numbers.
 */
export type DeviationCard = number[];

export const identityCard = (): DeviationCard => [...CARD_HEADINGS];

/**
 * Deviation (compass heading − magnetic heading) for a magnetic heading,
 * interpolated between the two neighbouring card entries. The interpolation
 * runs on unit vectors, so it also behaves across 359°/0°.
 */
export function deviation(card: DeviationCard, magneticHeading: number): number {
  if (card.length !== 12) return 0;
  const h = ((magneticHeading % 360) + 360) % 360;
  const idxA = Math.floor(h / 30);
  const idxB = (idxA + 1) % 12;
  const p = (h % 30) / 30;
  const devA = toRad((card[idxA] ?? 0) - idxA * 30);
  const devB = toRad((card[idxB] ?? 0) - idxB * 30);
  const x = (1 - p) * Math.sin(devA) + p * Math.sin(devB);
  const y = (1 - p) * Math.cos(devA) + p * Math.cos(devB);
  return norm180(toDeg(Math.atan2(x, y)));
}
