import { departureName, destinationName } from './endpoints';
import type { FrequencySection, FrequencySectionKind, Navlog } from './types';

export const KIND_LABEL: Record<FrequencySectionKind, string> = {
  departure: 'Departure',
  destination: 'Destination',
  alternate: 'Alternate',
  custom: 'Section',
};

/** The name a section's title falls back to: the departure, destination or alternate of the navlog. */
export function defaultSectionTitle(
  section: Pick<FrequencySection, 'kind'>,
  navlog: Navlog,
): string {
  switch (section.kind) {
    case 'departure':
      return departureName(navlog);
    case 'destination':
      return destinationName(navlog);
    case 'alternate':
      return navlog.alternate;
    default:
      return '';
  }
}

export const sectionTitle = (section: FrequencySection, navlog: Navlog): string =>
  section.title || defaultSectionTitle(section, navlog) || KIND_LABEL[section.kind];
