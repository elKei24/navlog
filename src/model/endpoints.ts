// Departure and destination of a navlog: the fields when set, else the ends of the route.

import type { Navlog } from './types';

export const departureName = (n: Navlog) => n.departure || n.waypoints[0]?.name || '';
export const destinationName = (n: Navlog) =>
  n.destination || n.waypoints[n.waypoints.length - 1]?.name || '';
