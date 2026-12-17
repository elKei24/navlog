// Persists the database in localStorage and exposes it to React.

import { useSyncExternalStore } from 'react';
import { EMPTY_DATABASE, type Aircraft, type Database, type Forecast, type Navlog } from './types';
import { upgradeAircraft, upgradeNavlog } from './upgrade';

export const STORAGE_KEY = 'navlog.db';

function load(): Database {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATABASE;
    const parsed = JSON.parse(raw) as Partial<Database>;
    return {
      version: 1,
      aircraft: (parsed.aircraft ?? []).map(upgradeAircraft),
      navlogs: (parsed.navlogs ?? []).map(upgradeNavlog),
    };
  } catch {
    return EMPTY_DATABASE;
  }
}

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
  list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];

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
  /** Stores a fetched forecast with its navlog. The pilot did not change anything, so `updatedAt` stays. */
  saveForecast(navlogId: string, forecast: Forecast | null) {
    const navlog = db.navlogs.find((n) => n.id === navlogId);
    if (!navlog || navlog.forecast === forecast) return;
    set({ ...db, navlogs: upsert(db.navlogs, { ...navlog, forecast }) });
  },
  /** Drops the forecasts of every navlog, when the automatic forecast is switched off. */
  clearForecasts() {
    if (db.navlogs.every((n) => n.forecast === null)) return;
    set({ ...db, navlogs: db.navlogs.map((n) => (n.forecast ? { ...n, forecast: null } : n)) });
  },
  deleteNavlog(id: string) {
    set({ ...db, navlogs: db.navlogs.filter((n) => n.id !== id) });
  },
  /** Merges imported data: items with a known id replace the stored ones, others are added. */
  merge(data: Partial<Database>) {
    let next = db;
    for (const a of data.aircraft ?? [])
      next = { ...next, aircraft: upsert(next.aircraft, upgradeAircraft(a)) };
    for (const n of data.navlogs ?? [])
      next = { ...next, navlogs: upsert(next.navlogs, upgradeNavlog(n)) };
    set(next);
  },
  replaceAll(data: Database) {
    set(data);
  },
};
