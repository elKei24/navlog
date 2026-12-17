// Fields of a navlog that fall back to something else when empty: the departure and
// destination to the ends of the route, the call sign to the aircraft.

import type { Aircraft, Navlog } from './types';

export const departureName = (n: Navlog) => n.departure || n.waypoints[0]?.name || '';
export const destinationName = (n: Navlog) =>
  n.destination || n.waypoints[n.waypoints.length - 1]?.name || '';

/** The call sign: the navlog's when set, else the registration of its aircraft. */
export const callsign = (n: Navlog, aircraft: Aircraft | undefined) =>
  n.callsign || aircraft?.registration || '';
