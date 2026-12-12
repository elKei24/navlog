// Pure helpers that return a navlog with its waypoint list changed.

import { newWaypoint } from './factory';
import type { Navlog, Waypoint } from './types';

export function insertWaypoint(navlog: Navlog, index: number, partial: Partial<Waypoint> = {}): { navlog: Navlog; waypoint: Waypoint } {
  const wps = navlog.waypoints;
  const i = Math.max(0, Math.min(wps.length, index));
  const neighbour = wps[i - 1] ?? wps[i];
  // Numbered after the highest "WP n" in use, so names stay unique after deletions.
  const used = wps.map((w) => /^WP (\d+)$/.exec(w.name)?.[1]).filter((n): n is string => n !== undefined).map(Number);
  const waypoint = newWaypoint({
    name: `WP ${Math.max(wps.length, ...used) + 1}`,
    altitude: neighbour?.altitude ?? 3000,
    ...partial,
  });
  return { navlog: { ...navlog, waypoints: [...wps.slice(0, i), waypoint, ...wps.slice(i)] }, waypoint };
}

export function updateWaypoint(navlog: Navlog, id: string, patch: Partial<Waypoint>): Navlog {
  return { ...navlog, waypoints: navlog.waypoints.map((w) => (w.id === id ? { ...w, ...patch } : w)) };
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
