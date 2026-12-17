// Fills in fields that older versions of the app did not store, for data from localStorage and from imported files.

import { newFrequencySection } from './factory';
import type { Aircraft, Frequency, FrequencySection, Navlog } from './types';

/** A navlog as an older version may have saved it. */
type StoredNavlog = Omit<Navlog, 'departure' | 'destination' | 'frequencySections'> & {
  departure?: string;
  destination?: string;
  frequencySections?: FrequencySection[];
  /** Until the sections existed: one list for departure and destination, one for the alternate. */
  frequencies?: Frequency[];
  alternateFrequencies?: Frequency[];
};

export function upgradeNavlog(stored: Navlog | StoredNavlog): Navlog {
  const { frequencies, alternateFrequencies, ...n } = stored as StoredNavlog;
  return {
    ...n,
    departure: n.departure ?? '',
    destination: n.destination ?? '',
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
