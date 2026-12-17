import { afterEach, describe, expect, it, vi } from 'vitest';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { EMPTY_DATABASE } from './types';
import { STORED_NAVLOGS } from './upgrade.fixtures';

const KEY = 'navlog.db';

/** A minimal in-memory localStorage. */
function fakeStorage(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

/** Loads the store module afresh on top of the given stored text. */
async function loadStore(stored?: string) {
  vi.resetModules();
  const storage = fakeStorage(stored === undefined ? {} : { [KEY]: stored });
  vi.stubGlobal('localStorage', storage);
  const store = await import('./store');
  expect(store.STORAGE_KEY).toBe(KEY);
  const persisted = () => JSON.parse(storage.getItem(KEY) ?? 'null');
  return { ...store, storage, persisted };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('store', () => {
  it('starts empty when nothing is stored', async () => {
    const { getDatabase } = await loadStore();
    expect(getDatabase()).toEqual(EMPTY_DATABASE);
  });

  it('loads the stored data and upgrades old navlogs', async () => {
    const a = newAircraft({ registration: 'EC-ABC' });
    const old = Object.values(STORED_NAVLOGS).map((json) => JSON.parse(json));
    const { getDatabase } = await loadStore(
      JSON.stringify({ version: 1, aircraft: [a], navlogs: old }),
    );
    const db = getDatabase();
    expect(db.aircraft).toEqual([a]);
    expect(db.navlogs.map((n) => n.id)).toEqual(old.map((n) => n.id));
    for (const n of db.navlogs) {
      expect(n.frequencySections.length).toBeGreaterThanOrEqual(3);
      expect(typeof n.departure).toBe('string');
    }
  });

  it('falls back to an empty database when the stored text is unreadable', async () => {
    const { getDatabase } = await loadStore('{not json');
    expect(getDatabase()).toEqual(EMPTY_DATABASE);
  });

  it('saves a navlog, stamps updatedAt and replaces it on the next save', async () => {
    const { actions, getDatabase, persisted } = await loadStore();
    const n = newNavlog({ title: 'First', updatedAt: '2020-01-01T00:00:00.000Z' });
    actions.saveNavlog(n);
    expect(getDatabase().navlogs).toHaveLength(1);
    expect(getDatabase().navlogs[0]!.updatedAt > n.updatedAt).toBe(true);
    actions.saveNavlog({ ...n, title: 'Renamed' });
    expect(getDatabase().navlogs.map((x) => x.title)).toEqual(['Renamed']);
    expect(persisted().navlogs.map((x: { title: string }) => x.title)).toEqual(['Renamed']);
  });

  it('stores a forecast without touching updatedAt, and clears them all', async () => {
    const { actions, getDatabase } = await loadStore();
    const n = newNavlog({ title: 'First' });
    actions.saveNavlog(n);
    const saved = getDatabase().navlogs[0]!;
    const forecast = {
      source: 'open-meteo' as const,
      fetchedAt: '2026-04-11T06:00:00.000Z',
      date: n.date,
      start: '2026-04-11T00:00:00.000Z',
      points: [],
    };
    actions.saveForecast(n.id, forecast);
    expect(getDatabase().navlogs[0]!.forecast).toBe(forecast);
    expect(getDatabase().navlogs[0]!.updatedAt).toBe(saved.updatedAt);
    actions.saveForecast('no such navlog', forecast);
    expect(getDatabase().navlogs).toHaveLength(1);
    actions.clearForecasts();
    expect(getDatabase().navlogs[0]!.forecast).toBeNull();
  });

  it('deletes a navlog', async () => {
    const { actions, getDatabase } = await loadStore();
    const n = newNavlog();
    actions.saveNavlog(n);
    actions.deleteNavlog(n.id);
    expect(getDatabase().navlogs).toEqual([]);
  });

  it('unlinks the navlogs of a deleted aircraft', async () => {
    const { actions, getDatabase, persisted } = await loadStore();
    const a = newAircraft();
    const b = newAircraft();
    actions.saveAircraft(a);
    actions.saveAircraft(b);
    actions.saveNavlog(newNavlog({ aircraftId: a.id }));
    actions.saveNavlog(newNavlog({ aircraftId: b.id }));
    actions.deleteAircraft(a.id);
    expect(getDatabase().aircraft).toEqual([b]);
    expect(getDatabase().navlogs.map((n) => n.aircraftId)).toEqual([null, b.id]);
    expect(persisted().aircraft).toEqual([b]);
  });

  it('merges imported data by id and upgrades what it adds', async () => {
    const { actions, getDatabase } = await loadStore();
    const a = newAircraft({ registration: 'OLD' });
    const n = newNavlog({ title: 'Mine', waypoints: [newWaypoint({ name: 'A' })] });
    actions.saveAircraft(a);
    actions.saveNavlog(n);
    const old = JSON.parse(Object.values(STORED_NAVLOGS)[0]!);
    actions.merge({
      aircraft: [{ ...a, registration: 'NEW' }, newAircraft({ registration: 'OTHER' })],
      navlogs: [{ ...n, title: 'Theirs' }, old],
    });
    const db = getDatabase();
    expect(db.aircraft.map((x) => x.registration)).toEqual(['NEW', 'OTHER']);
    expect(db.navlogs.map((x) => x.title)).toEqual(['Theirs', old.title]);
    expect(db.navlogs[1]!.frequencySections).toHaveLength(3);
  });

  it('replaces everything', async () => {
    const { actions, getDatabase, persisted } = await loadStore();
    actions.saveNavlog(newNavlog());
    actions.replaceAll({ version: 1, aircraft: [], navlogs: [] });
    expect(getDatabase()).toEqual({ version: 1, aircraft: [], navlogs: [] });
    expect(persisted()).toEqual({ version: 1, aircraft: [], navlogs: [] });
  });
});
