import { describe, expect, it } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import type { Navlog, Waypoint } from './types';
import { upgradeAircraft, upgradeNavlog } from './upgrade';
import { STORED_NAVLOGS } from './upgrade.fixtures';

/** A coarse type name, so that a stored value can be compared with a freshly created one. */
const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Every field of `fresh` exists in `actual` with a compatible type. */
function expectShapeOf(fresh: object, actual: object) {
  for (const [key, value] of Object.entries(fresh)) {
    expect(actual, `field ${key}`).toHaveProperty(key);
    const got = (actual as Record<string, unknown>)[key];
    // A field that starts as null may hold anything once set.
    if (value === null)
      expect(['null', 'string', 'number', 'object'], `field ${key}`).toContain(kind(got));
    else expect(kind(got), `field ${key}`).toBe(kind(value));
  }
}

describe('upgradeNavlog', () => {
  for (const [name, json] of Object.entries(STORED_NAVLOGS)) {
    it(`brings a navlog from the ${name} up to the current shape`, () => {
      const stored = JSON.parse(json) as Navlog;
      const n = upgradeNavlog(stored);
      expectShapeOf(newNavlog(), n);
      for (const w of n.waypoints) expectShapeOf(newWaypoint(), w);
      // What the pilot entered is kept.
      expect(n.id).toBe(stored.id);
      expect(n.title).toBe(stored.title);
      expect(n.waypoints).toHaveLength(stored.waypoints.length);
      expect(n).not.toHaveProperty('defaultWeather');
      // The old frequency lists are gone, their content lives on in the sections.
      expect(n).not.toHaveProperty('frequencies');
      expect(n).not.toHaveProperty('alternateFrequencies');
      expect(n.frequencySections.map((s) => s.kind)).toEqual(
        stored.frequencySections?.map((s) => s.kind) ?? ['departure', 'destination', 'alternate'],
      );
      // The ETD and the forecast start empty.
      expect(n.etd).toBe('');
      expect(n.forecast).toBeNull();
      // A second run changes nothing.
      expect(upgradeNavlog(n)).toEqual(n);
    });
  }

  it('moves the old frequency lists into the departure and alternate sections', () => {
    const n = upgradeNavlog(JSON.parse(STORED_NAVLOGS[Object.keys(STORED_NAVLOGS)[0]!]!));
    expect(n.frequencySections.map((s) => s.frequencies)).toEqual([
      [{ label: 'LECN TWR', value: '118.100' }],
      [],
      [{ label: 'LECH INFO', value: '123.500' }],
    ]);
  });

  it('fills in departure and destination as empty, so they fall back to the route', () => {
    const n = upgradeNavlog(JSON.parse(STORED_NAVLOGS[Object.keys(STORED_NAVLOGS)[0]!]!));
    expect(n.departure).toBe('');
    expect(n.destination).toBe('');
  });

  it('keeps departure and destination when they are stored', () => {
    const n = upgradeNavlog(JSON.parse(STORED_NAVLOGS[Object.keys(STORED_NAVLOGS)[1]!]!));
    expect([n.departure, n.destination]).toEqual(['LECN', 'LEVC']);
    expect(n.waypoints.map((w: Waypoint) => w.altitude)).toEqual([1500, null, 230]);
  });

  it('folds the default weather of the Weather tab into the first waypoint where nothing is entered', () => {
    const json = Object.values(STORED_NAVLOGS);
    // Standard defaults: nothing to keep.
    expect(upgradeNavlog(JSON.parse(json[0]!)).waypoints[0]!.weather).toEqual({});
    // Wind 090/10 and 22 °C at sea level, nowhere entered: to the first waypoint, the
    // temperature lapsed to its 1500 ft. The QNH is entered at the second waypoint and stays there.
    const second = upgradeNavlog(JSON.parse(json[1]!));
    expect(second.waypoints[0]!.weather).toEqual({
      windDir: 90,
      windSpeed: 10,
      temp: Math.round((22 - 1.98 * 1.5) * 10) / 10,
    });
    expect(second.waypoints[1]!.weather).toEqual({ qnh: 1020 });
    // The first waypoint's own QNH is kept, the wind and temperature join it.
    const third = upgradeNavlog(JSON.parse(json[2]!));
    expect(third.waypoints[0]!.weather).toEqual({
      qnh: 1021,
      windDir: 300,
      windSpeed: 12,
      temp: Math.round((9 - 1.98 * 1.181) * 10) / 10,
    });
  });

  it('leaves a current navlog untouched', () => {
    const n = newNavlog({
      title: 'Now',
      waypoints: [newWaypoint({ name: 'A' })],
      frequencySections: [],
    });
    expect(upgradeNavlog(n)).toEqual(n);
    expect(upgradeNavlog(JSON.parse(JSON.stringify(n)))).toEqual(n);
  });
});

describe('upgradeAircraft', () => {
  it('drops the call sign an aircraft used to have', () => {
    const a = newAircraft({ registration: 'EC-ABC' });
    expect(upgradeAircraft({ ...a, callsign: 'CLUB 12' })).toEqual(a);
    expect(upgradeAircraft(a)).toEqual(a);
  });
});
