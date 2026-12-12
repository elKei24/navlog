// Pure helpers that return a navlog with its waypoint list changed.

import { newWaypoint } from './factory';
import type { Navlog, Waypoint } from './types';

/** Altitude used for a waypoint whose altitude is not set and that has no predecessor. */
export const DEFAULT_ALTITUDE = 3000;

/** Matches the default names given to new waypoints. */
export const DEFAULT_NAME = /^WP \d+$/;

/** The altitude to fly at each waypoint: the one entered, or else the one inherited from the previous waypoint. */
export function effectiveAltitudes(waypoints: Waypoint[]): number[] {
  let current = DEFAULT_ALTITUDE;
  return waypoints.map((w) => (current = w.altitude ?? current));
}

/** Default name for a new waypoint, numbered after the highest "WP n" in use so names stay unique after deletions. */
export function defaultName(waypoints: Waypoint[]): string {
  const used = waypoints
    .map((w) => /^WP (\d+)$/.exec(w.name)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number);
  return `WP ${Math.max(waypoints.length, ...used) + 1}`;
}

/** Inserts a new waypoint before `index`. Its altitude is inherited from the previous waypoint unless given. */
export function insertWaypoint(
  navlog: Navlog,
  index: number,
  partial: Partial<Waypoint> = {},
): { navlog: Navlog; waypoint: Waypoint } {
  const wps = navlog.waypoints;
  const i = Math.max(0, Math.min(wps.length, index));
  const waypoint = newWaypoint({ name: defaultName(wps), ...partial });
  return {
    navlog: { ...navlog, waypoints: [...wps.slice(0, i), waypoint, ...wps.slice(i)] },
    waypoint,
  };
}

export function updateWaypoint(navlog: Navlog, id: string, patch: Partial<Waypoint>): Navlog {
  return {
    ...navlog,
    waypoints: navlog.waypoints.map((w) => (w.id === id ? { ...w, ...patch } : w)),
  };
}

export function removeWaypoint(navlog: Navlog, id: string): Navlog {
  return { ...navlog, waypoints: navlog.waypoints.filter((w) => w.id !== id) };
}

/** Moves a waypoint by `delta` positions (−1 = up, +1 = down). */
export function moveWaypoint(navlog: Navlog, id: string, delta: number): Navlog {
  const wps = [...navlog.waypoints];
  const i = wps.findIndex((w) => w.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= wps.length) return navlog;
  const [w] = wps.splice(i, 1);
  wps.splice(j, 0, w!);
  return { ...navlog, waypoints: wps };
}

export function reverseRoute(navlog: Navlog): Navlog {
  return { ...navlog, waypoints: [...navlog.waypoints].reverse() };
}
