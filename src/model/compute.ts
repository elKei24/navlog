// Derives the leg values of a navlog from its waypoints, the aircraft and the weather.

import { ISA_PRESSURE, isaTemp, pressureAltitude, trueAirspeed, windTriangle } from '../nav/air';
import { deviation } from '../nav/compass';
import { departureMs, seriesAt } from '../nav/forecast';
import { rhumbLine, rhumbMidpoint } from '../nav/geo';
import { magneticVariation } from '../nav/variation';
import { changeTime, requiredRate } from '../nav/vertical';
import { weatherAt, type Weather, type WeatherSample } from '../nav/weather';
import { forecastInputs, forecastPoint } from './openMeteo';
import type { Aircraft, ForecastValues, Navlog, Waypoint } from './types';
import { effectiveAltitudes } from './waypoints';

/** A climb or descent that does not fit into its leg at the aircraft's rate. */
export interface AltitudeWarning {
  kind: 'climb' | 'descent';
  /** Altitude change, ft, unsigned. */
  change: number;
  /** The aircraft's rate of climb or descent, ft/min. */
  rate: number;
  /** Rate it would take to make the change within the leg, ft/min. Infinity on a leg without length. */
  requiredRate: number;
  /** Minutes the change takes at the aircraft's rate. */
  time: number;
  /** Distance the change takes at the aircraft's rate and the leg's ground speed, NM. */
  distance: number;
}

export interface Leg {
  from: Waypoint;
  to: Waypoint;
  /** NM */
  distance: number;
  /** Distance from the departure to the start of this leg, NM. */
  distanceBefore: number;
  /** Trip distance still to fly after this leg, NM. */
  remainingDistance: number;
  /** True course of the rhumb line, i.e. of the straight line drawn on the map. */
  tc: number;
  altitudeFrom: number;
  altitudeTo: number;
  /** Mean altitude used for the airspeed computation. */
  altitudeMean: number;
  /** Weather at the middle of the leg. */
  weather: Weather;
  /** True whether the weather was entered at a waypoint of this leg or interpolated. */
  cas: number;
  casDerived: number;
  tas: number;
  wca: number;
  th: number;
  /** Variation as applied on the log: −E / +W. */
  variation: number;
  mh: number;
  deviation: number;
  ch: number;
  gs: number;
  /** Fuel flow used on this leg, per hour. */
  fuelFlow: number;
  /** Minutes. */
  ete: number;
  /** Minutes from takeoff to the end of this leg. */
  eteCumulative: number;
  fuel: number;
  /** Fuel left after this leg. */
  remainingFuel: number;
  /** Set when the leg is too short for its altitude change. Never set without an aircraft. */
  altitudeWarning?: AltitudeWarning;
}

export interface FuelPlan {
  taxi: number;
  trip: number;
  contingency: number;
  alternate: number;
  reserve: number;
  extra: number;
  required: number;
  onBoard: number;
  /** On board minus required. */
  margin: number;
  flow: number;
  unit: string;
}

/** Where a weather value of a waypoint comes from: typed by the pilot, the fetched forecast, or nowhere. */
export type WeatherSource = 'entered' | 'forecast' | 'none';

/** What the legs take from a waypoint besides its position: the planned time there and the weather. */
export interface WaypointWeatherInfo {
  /** Planned time over the waypoint, ms since the epoch (UTC); null without an ETD. */
  time: number | null;
  /** The forecast at the waypoint for that time, where one is fetched and the ETD is set. */
  forecast?: ForecastValues;
  source: { wind: WeatherSource; temp: WeatherSource; qnh: WeatherSource };
}

export interface Computed {
  legs: Leg[];
  /** One entry per waypoint, in route order. */
  waypoints: WaypointWeatherInfo[];
  /** The departure, ms since the epoch (UTC), when the date and the ETD are set. */
  departure: number | null;
  totalDistance: number;
  /** Minutes. */
  totalTime: number;
  totalFuel: number;
  /** Additional distance on top of the trip, with time and fuel at the trip's average ground speed. */
  extra: { distance: number; time: number; fuel: number };
  grandTotal: { distance: number; time: number; fuel: number };
  fuel: FuelPlan;
  /** Climb gradient note, e.g. "500 fpm (≈ 1000 ft in 2.7 NM)". */
  climbNote: string;
}

export const round = (x: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
};

/** The weather a waypoint contributes: what is entered there, and the forecast for what is not. */
function weatherInfo(wp: Waypoint, forecast: ForecastValues | undefined): WaypointWeatherInfo {
  const w = wp.weather;
  const windEntered = w.windDir !== undefined || w.windSpeed !== undefined;
  const source = (entered: boolean): WeatherSource =>
    entered ? 'entered' : forecast ? 'forecast' : 'none';
  return {
    time: null,
    forecast,
    source: {
      wind: source(windEntered),
      temp: source(w.temp !== undefined),
      qnh: source(w.qnh !== undefined),
    },
  };
}

function weatherSamples(
  waypoints: Waypoint[],
  altitudes: number[],
  infos: WaypointWeatherInfo[],
): WeatherSample[] {
  const samples: WeatherSample[] = [];
  let at = 0;
  waypoints.forEach((wp, i) => {
    if (i > 0) at += rhumbLine(waypoints[i - 1]!, wp).distance;
    const w = wp.weather;
    const { source, forecast } = infos[i]!;
    if (source.wind === 'none' && source.temp === 'none' && source.qnh === 'none') return;
    samples.push({
      at,
      altitude: altitudes[i]!,
      wind:
        source.wind === 'entered'
          ? { dir: w.windDir ?? 0, speed: w.windSpeed ?? 0 }
          : source.wind === 'forecast'
            ? { dir: forecast!.windDir, speed: forecast!.windSpeed }
            : undefined,
      temp: source.temp === 'entered' ? w.temp : forecast?.temp,
      qnh: source.qnh === 'entered' ? w.qnh : forecast?.qnh,
    });
  });
  return samples;
}

/** CAS for a leg: climb CAS over the part of the leg spent climbing, cruise CAS for the rest, distance-weighted. */
export function derivedCas(
  aircraft: Aircraft,
  distance: number,
  altitudeFrom: number,
  altitudeTo: number,
): number {
  const climb = altitudeTo - altitudeFrom;
  if (climb <= 0 || distance <= 0 || aircraft.climbRate <= 0) return aircraft.cruiseCas;
  const climbDistance = Math.min(distance, (climb / aircraft.climbRate) * (aircraft.climbCas / 60));
  return (
    (climbDistance * aircraft.climbCas + (distance - climbDistance) * aircraft.cruiseCas) / distance
  );
}

export function climbNote(aircraft: Aircraft): string {
  if (aircraft.climbRate <= 0) return '';
  const nmPer1000 = (1000 / aircraft.climbRate) * (aircraft.climbCas / 60);
  return `${aircraft.climbRate} fpm (≈ 1000 ft in ${round(nmPer1000, 1)} NM)`;
}

/** Checks whether the altitude change of a leg fits into its time at the aircraft's rate of climb or descent. */
export function altitudeWarning(
  aircraft: Pick<Aircraft, 'climbRate' | 'descentRate'>,
  altitudeFrom: number,
  altitudeTo: number,
  ete: number,
  gs: number,
): AltitudeWarning | undefined {
  const change = altitudeTo - altitudeFrom;
  if (change === 0) return undefined;
  const kind = change > 0 ? 'climb' : 'descent';
  const rate = kind === 'climb' ? aircraft.climbRate : aircraft.descentRate;
  // No rate entered: nothing to check against.
  if (!(rate > 0)) return undefined;
  const required = requiredRate(change, ete);
  // The tolerance keeps a change that fits exactly from warning over a rounding error.
  if (required <= rate * (1 + 1e-9)) return undefined;
  const time = changeTime(change, rate);
  return {
    kind,
    change: Math.abs(change),
    rate,
    requiredRate: required,
    time,
    distance: (time / 60) * gs,
  };
}

/** The warning as a sentence, e.g. for a tooltip. */
export function altitudeWarningText(leg: Leg): string {
  const w = leg.altitudeWarning;
  if (!w) return '';
  const need = `${w.kind === 'climb' ? 'Climb' : 'Descent'} of ${Math.round(w.change)} ft takes ${round(w.time, 1)} min at ${Math.round(w.rate)} ft/min`;
  if (!Number.isFinite(w.requiredRate)) return `${need}, but the leg has no length.`;
  return `${need} (${round(w.distance, 1)} NM), but the leg is only ${round(leg.ete, 1)} min (${round(leg.distance, 1)} NM) long. It would take ${Math.round(w.requiredRate)} ft/min.`;
}

export function compute(navlog: Navlog, aircraft: Aircraft | undefined): Computed {
  const ac = aircraft ?? {
    cruiseCas: 100,
    climbCas: 80,
    climbRate: 500,
    descentRate: 500,
    fuelFlow: 0,
    fuelUnit: 'gal',
    deviationCard: [] as number[],
  };
  const wps = navlog.waypoints;
  const date = new Date(navlog.date || Date.now());
  const altitudes = effectiveAltitudes(wps);

  // Legs are rhumb lines: a constant true course, and exactly the straight line shown on the Mercator map.
  const lines = wps.slice(1).map((wp, i) => rhumbLine(wps[i]!, wp));
  const totalDistance = lines.reduce((a, l) => a + l.distance, 0);

  const legsFor = (samples: WeatherSample[]): Leg[] => {
    const legs: Leg[] = [];
    let distanceBefore = 0;
    let eteCumulative = 0;
    let remainingFuel = navlog.fuelOnBoard - navlog.taxiFuel;
    for (let i = 0; i < wps.length - 1; i++) {
      const from = wps[i]!;
      const to = wps[i + 1]!;
      const { distance, bearing } = lines[i]!;
      const altitudeFrom = altitudes[i]!;
      const altitudeTo = altitudes[i + 1]!;
      const altitudeMean = (altitudeFrom + altitudeTo) / 2;
      // Where nothing is entered and no forecast applies: calm and the standard atmosphere.
      const fallback: Weather = {
        windDir: 0,
        windSpeed: 0,
        qnh: ISA_PRESSURE,
        temp: isaTemp(altitudeMean),
      };
      const weather = weatherAt(samples, distanceBefore + distance / 2, altitudeMean, fallback);
      const tc = distance > 0 ? bearing : 0;
      const casDerived = derivedCas(ac as Aircraft, distance, altitudeFrom, altitudeTo);
      const cas = from.casOverride ?? casDerived;
      const tas = trueAirspeed(cas, pressureAltitude(altitudeMean, weather.qnh), weather.temp);
      const { wca, th, gs } = windTriangle(tc, tas, weather.windDir, weather.windSpeed);
      const variationEast =
        from.variationOverride ?? magneticVariation(rhumbMidpoint(from, to), date);
      const variation = -variationEast;
      const mh = (((th + variation) % 360) + 360) % 360;
      const dev = deviation(ac.deviationCard, mh);
      const ch = (((mh + dev) % 360) + 360) % 360;
      const ete = gs > 0 ? (distance / gs) * 60 : 0;
      const fuelFlow = from.fuelFlowOverride ?? ac.fuelFlow;
      const fuel = (ete / 60) * fuelFlow;
      eteCumulative += ete;
      remainingFuel -= fuel;
      legs.push({
        from,
        to,
        distance,
        distanceBefore,
        remainingDistance: Math.max(0, totalDistance - distanceBefore - distance),
        tc,
        altitudeFrom,
        altitudeTo,
        altitudeMean,
        weather,
        cas,
        casDerived,
        tas,
        wca,
        th,
        variation,
        mh,
        deviation: dev,
        ch,
        gs,
        fuelFlow,
        ete,
        eteCumulative,
        fuel,
        remainingFuel,
        altitudeWarning: aircraft && altitudeWarning(aircraft, altitudeFrom, altitudeTo, ete, gs),
      });
      distanceBefore += distance;
    }
    return legs;
  };

  // The forecast is taken for the planned time over each waypoint. The times follow from the
  // legs, whose winds come from the forecast, so the legs are computed twice: once with what is
  // entered to get the times, then with the forecast at those times. The difference between the
  // two sets of times is minutes, well within an hourly forecast.
  const departure = departureMs(navlog.date, navlog.etd);
  let infos = wps.map((wp) => weatherInfo(wp, undefined));
  let legs = legsFor(weatherSamples(wps, altitudes, infos));
  const timesOf = (legs: Leg[]) =>
    wps.map((_, i) =>
      departure === null ? null : departure + (i > 0 ? legs[i - 1]!.eteCumulative * 60_000 : 0),
    );
  if (departure !== null && navlog.forecast) {
    const inputs = forecastInputs(navlog);
    const times = timesOf(legs);
    infos = wps.map((wp, i) => {
      const point = forecastPoint(navlog.forecast, navlog, inputs[i]!);
      const values = point && seriesAt(point.hours, Date.parse(navlog.forecast!.start), times[i]!);
      return weatherInfo(wp, values);
    });
    legs = legsFor(weatherSamples(wps, altitudes, infos));
  }
  const times = timesOf(legs);
  infos = infos.map((info, i) => ({ ...info, time: times[i]! }));

  const totalTime = legs.reduce((a, l) => a + l.ete, 0);
  const totalFuel = legs.reduce((a, l) => a + l.fuel, 0);
  const averageGs = totalTime > 0 ? totalDistance / (totalTime / 60) : ac.cruiseCas;
  const extraTime = averageGs > 0 ? (navlog.extraDistance / averageGs) * 60 : 0;
  const extra = {
    distance: navlog.extraDistance,
    time: extraTime,
    fuel: (extraTime / 60) * ac.fuelFlow,
  };
  const trip = totalFuel;
  const contingency = Math.max((5 / 60) * ac.fuelFlow, 0.05 * trip);
  const reserve = (navlog.reserveMinutes / 60) * ac.fuelFlow;
  const required =
    navlog.taxiFuel + trip + contingency + navlog.alternateFuel + reserve + extra.fuel;
  return {
    legs,
    waypoints: infos,
    departure,
    totalDistance,
    totalTime,
    totalFuel,
    extra,
    grandTotal: {
      distance: totalDistance + extra.distance,
      time: totalTime + extra.time,
      fuel: totalFuel + extra.fuel,
    },
    fuel: {
      taxi: navlog.taxiFuel,
      trip,
      contingency,
      alternate: navlog.alternateFuel,
      reserve,
      extra: extra.fuel,
      required,
      onBoard: navlog.fuelOnBoard,
      margin: navlog.fuelOnBoard - required,
      flow: ac.fuelFlow,
      unit: ac.fuelUnit,
    },
    climbNote: aircraft ? climbNote(aircraft) : '',
  };
}

/** Formats minutes as h:mm. */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}:${m.toString().padStart(2, '0')}`;
}

/** Formats a heading as three digits. */
export const fmtHeading = (deg: number) =>
  (((Math.round(deg) % 360) + 360) % 360).toString().padStart(3, '0');

/** Formats a signed correction, e.g. "+5" or "-1". */
export const fmtSigned = (x: number) => {
  const r = Math.round(x);
  return r === 0 ? '+0' : r > 0 ? `+${r}` : `${r}`;
};
