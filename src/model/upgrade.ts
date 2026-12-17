// Fills in fields that older versions of the app did not store, for data from localStorage and from imported files.

import { ISA_LAPSE } from '../nav/air';
import { newFrequencySection } from './factory';
import type { Aircraft, Frequency, FrequencySection, Navlog, Waypoint } from './types';
import { effectiveAltitudes } from './waypoints';

/** A navlog as an older version may have saved it. */
type StoredNavlog = Omit<
  Navlog,
  'departure' | 'destination' | 'frequencySections' | 'etd' | 'forecast'
> & {
  departure?: string;
  destination?: string;
  frequencySections?: FrequencySection[];
  etd?: string;
  forecast?: Navlog['forecast'];
  /** Until the forecast: the weather used where no waypoint had an entry, the temperature at sea level. */
  defaultWeather?: { windDir: number; windSpeed: number; qnh: number; temp: number | null };
  /** Until the sections existed: one list for departure and destination, one for the alternate. */
  frequencies?: Frequency[];
  alternateFrequencies?: Frequency[];
};

/**
 * The default weather of the Weather tab, which is gone, becomes an entry at the first waypoint
 * for each value that no waypoint has: a single entry is held constant along the route, as the
 * default was, so the legs compute as before. The standard values are not worth an entry.
 */
function foldDefaultWeather(
  waypoints: Waypoint[],
  dw: NonNullable<StoredNavlog['defaultWeather']>,
): Waypoint[] {
  const first = waypoints[0];
  if (!first) return waypoints;
  const none = (has: (w: Waypoint) => boolean) => !waypoints.some(has);
  const weather = { ...first.weather };
  if (
    dw.windSpeed > 0 &&
    none((w) => w.weather.windDir !== undefined || w.weather.windSpeed !== undefined)
  ) {
    weather.windDir = dw.windDir;
    weather.windSpeed = dw.windSpeed;
  }
  if (dw.qnh !== 1013 && none((w) => w.weather.qnh !== undefined)) weather.qnh = dw.qnh;
  if (dw.temp !== null && none((w) => w.weather.temp !== undefined))
    weather.temp = Math.round((dw.temp - ISA_LAPSE * effectiveAltitudes(waypoints)[0]!) * 10) / 10;
  return [{ ...first, weather }, ...waypoints.slice(1)];
}

export function upgradeNavlog(stored: Navlog | StoredNavlog): Navlog {
  const { frequencies, alternateFrequencies, defaultWeather, ...n } = stored as StoredNavlog;
  return {
    ...n,
    waypoints: defaultWeather ? foldDefaultWeather(n.waypoints, defaultWeather) : n.waypoints,
    departure: n.departure ?? '',
    destination: n.destination ?? '',
    etd: n.etd ?? '',
    forecast: n.forecast ?? null,
    frequencySections: n.frequencySections ?? [
      newFrequencySection('departure', { frequencies: frequencies ?? [] }),
      newFrequencySection('destination'),
      newFrequencySection('alternate', { frequencies: alternateFrequencies ?? [] }),
    ],
  };
}

/** Drops the call sign an aircraft had until the registration became the only fallback. */
export function upgradeAircraft(stored: Aircraft & { callsign?: string }): Aircraft {
  const { callsign: _callsign, ...a } = stored;
  return a;
}
