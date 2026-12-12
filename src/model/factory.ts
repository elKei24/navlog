import { identityCard } from '../nav/compass';
import type { Aircraft, Navlog, Waypoint } from './types';

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const today = () => new Date().toISOString().slice(0, 10);

export function newAircraft(partial: Partial<Aircraft> = {}): Aircraft {
  return {
    id: newId(),
    registration: '',
    type: '',
    callsign: '',
    cruiseCas: 100,
    climbCas: 80,
    climbRate: 500,
    descentRate: 500,
    fuelFlow: 8,
    fuelUnit: 'gal',
    deviationCard: identityCard(),
    notes: '',
    ...partial,
  };
}

export function newWaypoint(partial: Partial<Waypoint> = {}): Waypoint {
  return {
    id: newId(),
    name: '',
    note: '',
    lat: 0,
    lon: 0,
    altitude: null,
    vorIdent: '',
    vorFreq: '',
    weather: {},
    ...partial,
  };
}

export function newNavlog(partial: Partial<Navlog> = {}): Navlog {
  const now = new Date().toISOString();
  return {
    id: newId(),
    title: '',
    date: today(),
    pilot: '',
    aircraftId: null,
    callsign: '',
    departure: '',
    destination: '',
    alternate: '',
    alternateFuel: 0,
    taxiFuel: 0,
    reserveMinutes: 30,
    fuelOnBoard: 0,
    extraDistance: 0,
    notes: '',
    waypoints: [],
    frequencies: [],
    alternateFrequencies: [],
    fieldElevationDeparture: '',
    fieldElevationDestination: '',
    defaultWeather: { windDir: 0, windSpeed: 0, qnh: 1013, temp: null },
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}
