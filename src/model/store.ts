// Persists the database in localStorage and exposes it to React.

import { useSyncExternalStore } from 'react';
import { EMPTY_DATABASE, type Aircraft, type Database, type Navlog } from './types';

export const STORAGE_KEY = 'navlog.db';

function load(): Database {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATABASE;
    const parsed = JSON.parse(raw) as Partial<Database>;
    return { version: 1, aircraft: parsed.aircraft ?? [], navlogs: (parsed.navlogs ?? []).map(upgradeNavlog) };
  } catch {
    return EMPTY_DATABASE;
  }
}

/** Fills in fields that older versions of the app did not store. */
export const upgradeNavlog = (n: Navlog): Navlog => ({ ...n, departure: n.departure ?? '', destination: n.destination ?? '' });

let db: Database = typeof localStorage === 'undefined' ? EMPTY_DATABASE : load();
const listeners = new Set<() => void>();

function set(next: Database) {
  db = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    console.error('Could not save', e);
  }
  for (const l of listeners) l();
}

export const getDatabase = () => db;

export function useDatabase(): Database {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => db,
  );
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const actions = {
  saveAircraft(aircraft: Aircraft) {
    set({ ...db, aircraft: upsert(db.aircraft, aircraft) });
  },
  deleteAircraft(id: string) {
    set({
      ...db,
      aircraft: db.aircraft.filter((a) => a.id !== id),
      navlogs: db.navlogs.map((n) => (n.aircraftId === id ? { ...n, aircraftId: null } : n)),
    });
  },
  saveNavlog(navlog: Navlog) {
    set({ ...db, navlogs: upsert(db.navlogs, { ...navlog, updatedAt: new Date().toISOString() }) });
  },
  deleteNavlog(id: string) {
    set({ ...db, navlogs: db.navlogs.filter((n) => n.id !== id) });
  },
  /** Merges imported data: items with a known id replace the stored ones, others are added. */
  merge(data: Partial<Database>) {
    let next = db;
    for (const a of data.aircraft ?? []) next = { ...next, aircraft: upsert(next.aircraft, a) };
    for (const n of data.navlogs ?? []) next = { ...next, navlogs: upsert(next.navlogs, upgradeNavlog(n)) };
    set(next);
  },
  replaceAll(data: Database) {
    set(data);
  },
};
