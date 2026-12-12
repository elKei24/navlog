import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compute } from './compute';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { PLACEHOLDER } from './placeholders';
import { parse } from './transfer';

// The example in examples/ is what a new user imports first, so it has to keep loading and
// has to make sense: complete, with its aircraft and enough fuel.
const text = readFileSync(
  new URL('../../examples/castellon-to-valencia.json', import.meta.url),
  'utf8',
);
const data = parse(text);

describe('examples/castellon-to-valencia.json', () => {
  it('imports unchanged, in the shape the app stores today', () => {
    const raw = JSON.parse(text) as { aircraft: unknown[]; navlogs: unknown[] };
    expect(data.aircraft).toEqual(raw.aircraft);
    expect(data.navlogs).toEqual(raw.navlogs);
    for (const a of data.aircraft)
      expect(Object.keys(a).sort()).toEqual(Object.keys(newAircraft()).sort());
    for (const n of data.navlogs) {
      expect(Object.keys(n).sort()).toEqual(Object.keys(newNavlog()).sort());
      for (const w of n.waypoints)
        expect(Object.keys(w)).toEqual(expect.arrayContaining(Object.keys(newWaypoint())));
    }
  });

  it('has unique ids', () => {
    const ids = [
      ...data.aircraft.map((a) => a.id),
      ...data.navlogs.map((n) => n.id),
      ...data.navlogs.flatMap((n) => n.waypoints.map((w) => w.id)),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(data.navlogs.map((n) => [n.title, n] as const))('%s: plausible plan', (_title, n) => {
    const aircraft = data.aircraft.find((a) => a.id === n.aircraftId);
    expect(aircraft).toBeDefined();
    const r = compute(n, aircraft);
    expect(r.legs).toHaveLength(n.waypoints.length - 1);
    for (const leg of r.legs) {
      expect(leg.distance).toBeGreaterThan(2);
      expect(leg.distance).toBeLessThan(40);
      expect(leg.gs).toBeGreaterThan(50);
      expect(Number.isFinite(leg.ch)).toBe(true);
    }
    expect(r.fuel.margin).toBeGreaterThan(0);
  });

  it('is where the sample values in empty form fields come from', () => {
    const n = data.navlogs[0]!;
    const departure = n.frequencySections.find((s) => s.kind === 'departure')!.frequencies[0]!;
    expect(PLACEHOLDER).toEqual({
      aircraftType: data.aircraft[0]!.type,
      alternate: n.alternate,
      fieldElevationDeparture: n.fieldElevationDeparture,
      fieldElevationDestination: n.fieldElevationDestination,
      frequencyLabel: departure.label,
      frequencyValue: departure.value,
    });
  });
});
