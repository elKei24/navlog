// Stored data. Everything is plain JSON so it can be exported and imported.

export type FuelUnit = 'gal' | 'L';

export interface Aircraft {
  id: string;
  registration: string;
  /** Type designator, e.g. C172. */
  type: string;
  /** Calibrated airspeed in cruise, kt. */
  cruiseCas: number;
  /** Calibrated airspeed in climb, kt. */
  climbCas: number;
  /** Rate of climb, ft/min. */
  climbRate: number;
  /** Rate of descent, ft/min. */
  descentRate: number;
  /** Fuel flow in cruise, per hour. */
  fuelFlow: number;
  fuelUnit: FuelUnit;
  /** Compass heading to steer for magnetic headings 0, 30, …, 330. */
  deviationCard: number[];
  notes: string;
}

/** Weather entered at a waypoint. Every value is optional; missing ones are interpolated from the neighbours. */
export interface WaypointWeather {
  /** Degrees true, where the wind comes from. */
  windDir?: number;
  windSpeed?: number;
  /** Outside air temperature at the waypoint altitude, °C. */
  temp?: number;
  qnh?: number;
}

export interface Waypoint {
  id: string;
  name: string;
  /** Second line under the name, e.g. a visual description. */
  note: string;
  lat: number;
  lon: number;
  /** Altitude at the waypoint, ft. `null` inherits the altitude of the previous waypoint (see `effectiveAltitudes`). */
  altitude: number | null;
  vorIdent: string;
  vorFreq: string;
  weather: WaypointWeather;
  /** CAS for the leg starting here, overriding the value derived from the aircraft. */
  casOverride?: number;
  /** Variation for the leg starting here in degrees, positive east, overriding the WMM value. */
  variationOverride?: number;
  /** Fuel flow for the leg starting here, per hour in the aircraft's unit, overriding the aircraft's cruise value. */
  fuelFlowOverride?: number;
}

export interface Frequency {
  label: string;
  value: string;
}

export type FrequencySectionKind = 'departure' | 'destination' | 'alternate' | 'custom';

/** A titled group of frequencies, one box column on the printed sheet. */
export interface FrequencySection {
  id: string;
  kind: FrequencySectionKind;
  /** Empty: derived from the kind, i.e. the departure, destination or alternate name (see `sectionTitle`). */
  title: string;
  frequencies: Frequency[];
}

/** Wind, temperature at the waypoint altitude and QNH, as a forecast gives them for one hour. */
export interface ForecastValues {
  /** Degrees true, where the wind comes from. */
  windDir: number;
  windSpeed: number;
  /** °C at the altitude of the waypoint. */
  temp: number;
  qnh: number;
}

/** The forecast fetched for one waypoint, and the inputs it was fetched for, which tell when it is stale. */
export interface ForecastPoint {
  waypointId: string;
  lat: number;
  lon: number;
  /** The effective altitude of the waypoint at the time of the fetch, ft. */
  altitude: number;
  /** One entry per hour from `Forecast.start`; `null` where the model has no value. */
  hours: (ForecastValues | null)[];
}

/** The weather forecast fetched from Open-Meteo for the waypoints of a navlog, hour by hour. */
export interface Forecast {
  source: 'open-meteo';
  /** When it was fetched, ISO. */
  fetchedAt: string;
  /** The date it was fetched for, YYYY-MM-DD; the hours cover this day and the next, UTC. */
  date: string;
  /** The first hour of the series, ISO, UTC. */
  start: string;
  points: ForecastPoint[];
}

export interface Navlog {
  id: string;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** Estimated time of departure, UTC, HH:MM; empty when not set. */
  etd: string;
  pilot: string;
  aircraftId: string | null;
  /** Overrides the registration of the aircraft as call sign when set. See `callsign` in `endpoints.ts`. */
  callsign: string;
  /** Departure and destination aerodromes. Empty means the first / last waypoint of the route (see `departureName`). */
  departure: string;
  destination: string;
  alternate: string;
  /** Fuel to the alternate, in the aircraft's fuel unit. */
  alternateFuel: number;
  taxiFuel: number;
  /** Final reserve, minutes. */
  reserveMinutes: number;
  fuelOnBoard: number;
  /** Additional distance planned on top of the trip, NM. */
  extraDistance: number;
  notes: string;
  waypoints: Waypoint[];
  /** By default one section each for departure, destination and alternate; the pilot can add, rename and remove sections. */
  frequencySections: FrequencySection[];
  fieldElevationDeparture: string;
  fieldElevationDestination: string;
  /** The forecast fetched for the waypoints, used where nothing is entered; `null` until fetched. */
  forecast: Forecast | null;
  createdAt: string;
  updatedAt: string;
}

export interface Database {
  version: 1;
  aircraft: Aircraft[];
  navlogs: Navlog[];
}

export const EMPTY_DATABASE: Database = { version: 1, aircraft: [], navlogs: [] };
