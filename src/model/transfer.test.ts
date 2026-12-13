import { afterEach, describe, expect, it, vi } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import {
  canPickSaveLocation,
  navlogBundle,
  parse,
  safeFilename,
  saveFile,
  serialize,
} from './transfer';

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

describe('saveFile', () => {
  const written: string[] = [];
  const handle = (name: string) => ({
    name,
    createWritable: async () => ({
      write: async (t: string) => void written.push(t),
      close: async () => {},
    }),
  });
  const browser = (showSaveFilePicker?: unknown) => {
    const clicked: { href: string; download: string }[] = [];
    vi.stubGlobal('window', { isSecureContext: true, showSaveFilePicker });
    vi.stubGlobal('document', {
      createElement: () => {
        const a = { href: '', download: '', click: () => void clicked.push(a) };
        return a;
      },
    });
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
    return clicked;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    written.length = 0;
  });
  it('writes to the file the user picked, under its name', async () => {
    const picker = vi
      .fn<(options: { suggestedName: string }) => Promise<ReturnType<typeof handle>>>()
      .mockResolvedValue(handle('renamed.json'));
    const clicked = browser(picker);
    expect(canPickSaveLocation()).toBe(true);
    expect(await saveFile('a.json', '{}')).toEqual({ outcome: 'saved', name: 'renamed.json' });
    expect(picker.mock.calls[0]?.[0]).toMatchObject({ suggestedName: 'a.json' });
    expect(written).toEqual(['{}']);
    expect(clicked).toEqual([]);
  });
  it('reports a cancelled picker without downloading', async () => {
    const clicked = browser(async () => {
      throw new DOMException('cancelled', 'AbortError');
    });
    expect(await saveFile('a.json', '{}')).toEqual({ outcome: 'cancelled' });
    expect(clicked).toEqual([]);
  });
  it('downloads where there is no picker or it is refused', async () => {
    let clicked = browser();
    expect(canPickSaveLocation()).toBe(false);
    expect(await saveFile('a.json', '{}')).toEqual({ outcome: 'downloaded', name: 'a.json' });
    expect(clicked).toMatchObject([{ download: 'a.json' }]);
    clicked = browser(async () => {
      throw new DOMException('no', 'SecurityError');
    });
    expect(await saveFile('b.json', '{}')).toEqual({ outcome: 'downloaded', name: 'b.json' });
    expect(clicked).toMatchObject([{ download: 'b.json' }]);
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
