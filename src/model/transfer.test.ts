import { describe, expect, it } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { navlogBundle, parse, safeFilename, serialize } from './transfer';

describe('transfer', () => {
  it('round-trips aircraft and navlogs', () => {
    const a = newAircraft({ registration: 'OO-WAR' });
    const n = newNavlog({
      title: 'Test',
      aircraftId: a.id,
      waypoints: [newWaypoint({ name: 'A', lat: 1, lon: 2 })],
    });
    const parsed = parse(serialize({ aircraft: [a], navlogs: [n] }));
    expect(parsed.aircraft).toEqual([a]);
    expect(parsed.navlogs).toEqual([n]);
  });
  it('bundles only the aircraft a navlog uses', () => {
    const a = newAircraft();
    const b = newAircraft();
    const n = newNavlog({ aircraftId: b.id });
    expect(navlogBundle(n, [a, b]).aircraft).toEqual([b]);
    expect(navlogBundle(newNavlog(), [a, b]).aircraft).toEqual([]);
  });
  it('accepts a raw database dump', () => {
    const parsed = parse(JSON.stringify({ version: 1, aircraft: [newAircraft()], navlogs: [] }));
    expect(parsed.aircraft).toHaveLength(1);
  });
  it('rejects bad input with readable errors', () => {
    expect(() => parse('nope')).toThrow(/JSON/);
    expect(() => parse('[]')).toThrow(/navlog data/);
    expect(() => parse('{"format":"other"}')).toThrow(/not exported/);
    expect(() => parse('{"version":2,"aircraft":[]}')).toThrow(/version/);
    expect(() => parse('{"aircraft":[],"navlogs":[]}')).toThrow(/no aircraft/);
    expect(() => parse('{"navlogs":[{"id":"x","waypoints":[{"id":"w","lat":"1"}]}]}')).toThrow(
      /waypoint/,
    );
    expect(() => parse('{"aircraft":[{"id":"x","registration":"R"}]}')).toThrow(/deviation card/);
  });
  it('makes safe file names', () => {
    expect(safeFilename('Morella / LECN')).toBe('Morella_LECN');
    expect(safeFilename('***')).toBe('export');
    expect(safeFilename('Peñíscola 2026-04-11')).toBe('Peñíscola_2026-04-11');
  });
});

describe('upgrade', () => {
  it('turns the old frequency lists into sections', async () => {
    const { upgradeNavlog } = await import('./upgrade');
    const { frequencySections, departure, destination, ...rest } = newNavlog({ title: 'Old' });
    const old = {
      ...rest,
      frequencies: [{ label: 'TWR', value: '118.100' }],
      alternateFrequencies: [{ label: 'INFO', value: '123.500' }],
    };
    const n = upgradeNavlog(old);
    expect(n.departure).toBe('');
    expect(n.destination).toBe('');
    expect(n.frequencySections.map((s) => [s.kind, s.frequencies.length])).toEqual([
      ['departure', 1],
      ['destination', 0],
      ['alternate', 1],
    ]);
    expect('frequencies' in n).toBe(false);
    expect(upgradeNavlog(newNavlog({ frequencySections: [] })).frequencySections).toEqual([]);
  });

  it('is applied to imported files', () => {
    const n = newNavlog({ title: 'Imported' });
    const text = serialize({
      navlogs: [
        {
          ...n,
          frequencySections: undefined as never,
          frequencies: [{ label: 'GND', value: '121.900' }],
        } as never,
      ],
    });
    const parsed = parse(text);
    expect(parsed.navlogs[0]?.frequencySections[0]?.frequencies).toEqual([
      { label: 'GND', value: '121.900' },
    ]);
  });

  it('derives section titles from the flight', async () => {
    const { sectionTitle } = await import('./frequencies');
    const n = newNavlog({
      waypoints: [newWaypoint({ name: 'LECN' }), newWaypoint({ name: 'LEVC' })],
      alternate: 'LECH',
    });
    expect(n.frequencySections.map((s) => sectionTitle(s, n))).toEqual(['LECN', 'LEVC', 'LECH']);
    const [first] = n.frequencySections;
    expect(sectionTitle({ ...first!, title: 'Castellón' }, n)).toBe('Castellón');
    expect(sectionTitle({ id: 'x', kind: 'custom', title: '', frequencies: [] }, n)).toBe(
      'Section',
    );
    expect(
      sectionTitle({ id: 'x', kind: 'alternate', title: '', frequencies: [] }, newNavlog()),
    ).toBe('Alternate');
  });
});

describe('endpoints', () => {
  it('fall back to the ends of the route', async () => {
    const { departureName, destinationName } = await import('./endpoints');
    const { newNavlog, newWaypoint } = await import('./factory');
    const n = newNavlog({
      waypoints: [
        newWaypoint({ name: 'LECN' }),
        newWaypoint({ name: 'Morella' }),
        newWaypoint({ name: 'LECN' }),
      ],
    });
    expect([departureName(n), destinationName(n)]).toEqual(['LECN', 'LECN']);
    n.destination = 'LECH';
    expect(destinationName(n)).toBe('LECH');
    expect(departureName(newNavlog())).toBe('');
  });
});
