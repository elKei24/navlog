// Stored data. Everything is plain JSON so it can be exported and imported.

export type FuelUnit = 'gal' | 'L';

export interface Aircraft {
  id: string;
  registration: string;
  /** Type designator, e.g. C172. */
  type: string;
  callsign: string;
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

export interface Navlog {
  id: string;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  pilot: string;
  aircraftId: string | null;
  /** Overrides the aircraft's call sign (or, without one, its registration) when set. See `callsign` in `endpoints.ts`. */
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
  /** Weather used where nothing is entered at any waypoint. The temperature is at sea level, `null` means ISA. */
  defaultWeather: { windDir: number; windSpeed: number; qnh: number; temp: number | null };
  createdAt: string;
  updatedAt: string;
}

export interface Database {
  version: 1;
  aircraft: Aircraft[];
  navlogs: Navlog[];
}

export const EMPTY_DATABASE: Database = { version: 1, aircraft: [], navlogs: [] };
