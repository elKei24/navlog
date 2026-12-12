import { describe, expect, it } from 'vitest';
import { newNavlog, newWaypoint } from './factory';
import { insertWaypoint, moveWaypoint, removeWaypoint, reverseRoute, updateWaypoint } from './waypoints';

const base = () =>
  newNavlog({ waypoints: [newWaypoint({ name: 'A', altitude: 1000 }), newWaypoint({ name: 'B', altitude: 2000 })] });

describe('waypoint helpers', () => {
  it('inserts with the altitude of the previous waypoint', () => {
    const { navlog, waypoint } = insertWaypoint(base(), 1, { lat: 1, lon: 2 });
    expect(navlog.waypoints.map((w) => w.name)).toEqual(['A', 'WP 3', 'B']);
    expect(waypoint.altitude).toBe(1000);
    expect(insertWaypoint(base(), 0).waypoint.altitude).toBe(1000);
    expect(insertWaypoint(newNavlog(), 5).waypoint.altitude).toBe(3000);
  });
  it('does not reuse a name that is still in use', () => {
    const n = newNavlog({ waypoints: [newWaypoint({ name: 'WP 1' }), newWaypoint({ name: 'WP 7' })] });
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
