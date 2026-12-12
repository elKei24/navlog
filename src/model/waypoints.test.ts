import { describe, expect, it } from 'vitest';
import { newNavlog, newWaypoint } from './factory';
import {
  effectiveAltitudes,
  insertWaypoint,
  moveWaypoint,
  removeWaypoint,
  reverseRoute,
  updateWaypoint,
} from './waypoints';

const base = () =>
  newNavlog({
    waypoints: [
      newWaypoint({ name: 'A', altitude: 1000 }),
      newWaypoint({ name: 'B', altitude: 2000 }),
    ],
  });

describe('waypoint helpers', () => {
  it('inserts without an altitude of its own, so it inherits the previous one', () => {
    const { navlog, waypoint } = insertWaypoint(base(), 1, { lat: 1, lon: 2 });
    expect(navlog.waypoints.map((w) => w.name)).toEqual(['A', 'WP 3', 'B']);
    expect(waypoint.altitude).toBeNull();
    expect(effectiveAltitudes(navlog.waypoints)).toEqual([1000, 1000, 2000]);
    expect(insertWaypoint(base(), 0, { altitude: 500 }).waypoint.altitude).toBe(500);
  });
  it('inherits altitudes forward and follows changes of the previous waypoint', () => {
    const wps = [
      newWaypoint({ altitude: null }),
      newWaypoint({ altitude: 1500 }),
      newWaypoint({ altitude: null }),
      newWaypoint({ altitude: null }),
      newWaypoint({ altitude: 4000 }),
    ];
    expect(effectiveAltitudes(wps)).toEqual([3000, 1500, 1500, 1500, 4000]);
    wps[1] = { ...wps[1]!, altitude: 2500 };
    expect(effectiveAltitudes(wps)).toEqual([3000, 2500, 2500, 2500, 4000]);
    expect(effectiveAltitudes([])).toEqual([]);
  });
  it('does not reuse a name that is still in use', () => {
    const n = newNavlog({
      waypoints: [newWaypoint({ name: 'WP 1' }), newWaypoint({ name: 'WP 7' })],
    });
    expect(insertWaypoint(n, 2).waypoint.name).toBe('WP 8');
  });
  it('updates, removes, moves and reverses', () => {
    const n = base();
    const id = n.waypoints[0]!.id;
    expect(updateWaypoint(n, id, { name: 'Z' }).waypoints[0]!.name).toBe('Z');
    expect(removeWaypoint(n, id).waypoints).toHaveLength(1);
    expect(moveWaypoint(n, id, 1).waypoints.map((w) => w.name)).toEqual(['B', 'A']);
    expect(moveWaypoint(n, id, -1)).toBe(n);
    expect(reverseRoute(n).waypoints.map((w) => w.name)).toEqual(['B', 'A']);
  });
});
