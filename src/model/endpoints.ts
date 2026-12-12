// Fields of a navlog that fall back to something else when empty: the departure and
// destination to the ends of the route, the call sign to the aircraft.

import type { Aircraft, Navlog } from './types';

export const departureName = (n: Navlog) => n.departure || n.waypoints[0]?.name || '';
export const destinationName = (n: Navlog) =>
  n.destination || n.waypoints[n.waypoints.length - 1]?.name || '';

/** The call sign a navlog falls back to: the aircraft's, else its registration. */
export const defaultCallsign = (aircraft: Aircraft | undefined) =>
  aircraft?.callsign || aircraft?.registration || '';

export const callsign = (n: Navlog, aircraft: Aircraft | undefined) =>
  n.callsign || defaultCallsign(aircraft);
