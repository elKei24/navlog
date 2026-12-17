// The help texts: what each field and column is for, and how each number of a leg came about.
// `HELP` is the static part; `legHelp` words the values of one leg with the inputs that made them.

import { densityRatio, isaTemp, ISA_PRESSURE, pressureAltitude } from '../nav/air';
import { CARD_HEADINGS } from '../nav/compass';
import { rhumbMidpoint } from '../nav/geo';
import { magneticVariation } from '../nav/variation';
import { utcClock } from '../nav/forecast';
import {
  altitudeWarningText,
  fmtHeading,
  fmtSigned,
  formatMinutes,
  round,
  type Leg,
  type WaypointWeatherInfo,
  type WeatherSource,
} from './compute';
import type { Aircraft, Navlog } from './types';

export interface HelpText {
  /** The full name of an abbreviated label, shown as the heading of the help. */
  title?: string;
  /** One or more paragraphs, separated by blank lines. */
  text: string;
}

/** The static help, by field or column. */
export const HELP = {
  // The legs table: the columns.
  checkpoint: {
    title: 'Check point',
    text: 'The waypoints of the route, in order. The first line is the name, the second a note on what to look for: a lake, a railway crossing, a town on the left. Both are printed on the sheet.\n\nClick a row to select the waypoint on the map.',
  },
  vor: {
    title: 'VOR',
    text: 'Ident and frequency of a VOR to use near this waypoint, printed next to it on the sheet. Nothing is computed from it.',
  },
  tc: {
    title: 'True course',
    text: 'The direction of the leg over the ground, in degrees from true north. The leg is a rhumb line, so the course is the same along the whole leg: it is the straight line drawn on the map.',
  },
  alt: {
    title: 'Altitude (ft)',
    text: 'The altitude at the waypoint. Leave the field empty to keep the altitude of the previous waypoint, shown in italics: it follows when that one changes. The first waypoint without an altitude uses 3000 ft.\n\nThe leg row shows the altitude flown from one waypoint to the next. A leg too short for its climb or descent is marked ⚠.',
  },
  wind: {
    title: 'Wind',
    text: 'The wind at the waypoint: the direction it comes from, in degrees true, and the speed in knots. The forecast from Open-Meteo for the altitude of the waypoint and the planned time there is shown in italics while the field is empty; type a value to use your own. The legs in between get values interpolated along the route, and beyond the first and last entry the nearest one is held, so a single entry sets the wind of the whole route. Forecasts and METARs give the wind in degrees true, as needed here; the tower reports it in degrees magnetic.',
  },
  temp: {
    title: 'Temperature (°C)',
    text: 'The outside air temperature at the altitude of the waypoint. It gives the true airspeed. The forecast is shown in italics while the field is empty; type a value to use your own. Between the entries it is interpolated as a sea-level value with the ISA lapse rate of 2 °C per 1000 ft, so a temperature from the airfield gives the right value at cruising altitude.',
  },
  qnh: {
    title: 'QNH (hPa)',
    text: 'The QNH at the waypoint, as reported by the airfields. It gives the pressure altitude, and from that the true airspeed. The forecast mean sea-level pressure is shown in italics while the field is empty; type a value to use your own. Interpolated between the entries; without any, 1013 hPa.',
  },
  cas: {
    title: 'Calibrated airspeed (kt)',
    text: 'The airspeed the leg is flown at: the cruise CAS of the aircraft, or on a climbing leg a mix of climb and cruise CAS by distance. Type a value to use another speed on this leg, for instance for a descent; clear the field to go back to the derived one.',
  },
  tas: {
    title: 'True airspeed (kt)',
    text: 'The speed through the air: the CAS corrected for the air density at the pressure altitude and temperature of the leg. Higher and warmer air means a higher TAS for the same CAS.',
  },
  wca: {
    title: 'Wind correction angle',
    text: 'How far to turn into the wind to stay on the course, in degrees. −L is to the left, +R to the right.',
  },
  th: {
    title: 'True heading',
    text: 'Where the nose points, in degrees from true north: the true course plus the wind correction angle.',
  },
  var: {
    title: 'Magnetic variation',
    text: 'The difference between true and magnetic north at the middle of the leg, from the World Magnetic Model for the date of the flight. Shown as applied to the heading, −E / +W: east is least, west is best.\n\nType the variation of your chart, east positive, to use it instead; clear the field to go back to the model.',
  },
  mh: {
    title: 'Magnetic heading',
    text: 'The true heading with the variation applied: the heading on a compass without deviation.',
  },
  dev: {
    title: 'Compass deviation',
    text: 'The error of the compass on this heading, from the deviation card of the aircraft, interpolated between its entries. +0 without a card.',
  },
  ch: {
    title: 'Compass heading',
    text: 'The heading to steer on the aircraft compass: the magnetic heading plus the deviation.',
  },
  dist: { title: 'Distance (NM)', text: 'The length of the leg.' },
  rem: {
    title: 'Distance remaining (NM)',
    text: 'The distance still to fly to the last waypoint after this leg.',
  },
  gs: {
    title: 'Ground speed (kt)',
    text: 'The speed over the ground: the TAS with the wind of the leg.',
  },
  ete: {
    title: 'Estimated time en route (min)',
    text: 'The time for the leg: its distance at its ground speed.',
  },
  eta: {
    title: 'Time since take-off',
    text: 'The times of the legs so far added up, h:mm. In flight, add the take-off time to get the ETA at the waypoint. With an ETD in the Flight tab, the help of each value names the planned time in UTC.',
  },
  ff: {
    title: 'Fuel flow (per hour)',
    text: 'The fuel flow on the leg, in the unit of the aircraft. The cruise flow of the aircraft; type a value to use another on this leg, clear the field to go back.',
  },
  fuel: { title: 'Fuel for the leg', text: 'The time of the leg at its fuel flow.' },
  fuelRem: {
    title: 'Fuel remaining',
    text: 'The fuel left at the end of the leg: the fuel on board minus the taxi fuel and the fuel of the legs so far. Both are entered in the Fuel tab.',
  },
  // The legs table: the toolbar and the totals.
  aircraftPick: {
    title: 'Aircraft',
    text: 'The aircraft of this flight. Its speeds, rate of climb, fuel flow and deviation card go into every leg. Add and edit aircraft with the Aircraft button in the top bar.',
  },
  totalTrip: {
    title: 'Total trip',
    text: 'The legs added up: distance, time and fuel from the first waypoint to the last.',
  },
  extraDistance: {
    title: 'Additional distance',
    text: 'A distance on top of the route, for the circuit, a diversion around weather or some sightseeing. It is flown at the average ground speed of the trip and counts in the fuel plan and in the totals of the sheet.',
  },
  grandTotal: { title: 'Total', text: 'The trip plus the additional distance.' },
  // The waypoint card.
  wpName: {
    title: 'Name',
    text: 'The name of the waypoint, as printed on the sheet. New waypoints are named after the nearest place on the map and follow the marker when dragged; a name you typed stays.',
  },
  wpNote: {
    title: 'Note',
    text: 'What to look for at the waypoint, printed under the name.',
  },
  wpPosition: {
    title: 'Position',
    text: 'Latitude and longitude in decimal degrees, north and east positive. Drag the marker on the map to move the waypoint, or type the coordinates.',
  },
  // The Flight tab.
  title: {
    title: 'Title',
    text: 'The name of this navlog in the list of navlogs and on the sheet. It also names the PDF when you print.',
  },
  date: {
    title: 'Date',
    text: 'The date of the flight, printed on the sheet. The magnetic variation is computed for this date, and the weather forecast is fetched for it.',
  },
  etd: {
    title: 'Estimated time of departure (UTC)',
    text: 'The planned take-off time in UTC, printed next to the date. From it and the times of the legs, each waypoint gets a planned time, and the weather forecast is taken for that time at each waypoint. Without an ETD the forecast is fetched but not used; the settings say so.',
  },
  pilot: { title: 'Pilot', text: 'Printed in the header of the sheet.' },
  callsign: {
    title: 'Call sign',
    text: 'The call sign for this flight, printed in the header. Empty: the registration of the aircraft.',
  },
  departure: {
    title: 'Departure',
    text: 'The departure aerodrome, printed in the header. Empty: the first waypoint of the route.',
  },
  destination: {
    title: 'Destination',
    text: 'The destination aerodrome, printed in the header. Empty: the last waypoint of the route.',
  },
  alternate: {
    title: 'Alternate',
    text: 'The alternate aerodrome, printed in the header and used as the title of the alternate frequency section.',
  },
  fieldElevation: {
    title: 'Field elevation',
    text: 'The elevation of the aerodrome, printed next to its name on the sheet. Free text; nothing is computed from it.',
  },
  notes: {
    title: 'Notes',
    text: 'Printed in the notes box of the sheet: reporting points, the circuit, who to call where.',
  },
  // The Fuel tab.
  taxi: {
    title: 'Taxi fuel',
    text: 'The fuel for start-up, taxi and run-up before take-off. It is taken off the fuel on board before the first leg.',
  },
  trip: {
    title: 'Trip fuel',
    text: 'The fuel for all legs: the fuel column of the legs table added up.',
  },
  contingency: {
    title: 'Contingency fuel',
    text: 'A reserve for the unforeseen: the larger of 5 minutes at the cruise fuel flow and 5 % of the trip fuel.',
  },
  alternateFuel: {
    title: 'Alternate fuel',
    text: 'The fuel from the destination to the alternate, as you estimate it.',
  },
  reserve: {
    title: 'Final reserve',
    text: 'The fuel to still have at the destination, as minutes at the cruise fuel flow. VFR rules usually ask for at least 30 minutes by day and 45 at night; check yours.',
  },
  additional: {
    title: 'Additional fuel',
    text: 'The fuel for the additional distance entered below the legs table, at the average ground speed of the trip and the cruise fuel flow.',
  },
  required: {
    title: 'Fuel required',
    text: 'Taxi, trip, contingency, alternate, final reserve and additional fuel added up: the least to have on board.',
  },
  onBoard: {
    title: 'Fuel on board',
    text: 'The usable fuel at engine start. The endurance next to it is this fuel at the cruise fuel flow.',
  },
  margin: {
    title: 'Margin',
    text: 'The fuel on board minus the fuel required, and the minutes it lasts at the cruise fuel flow. Red when it is negative: the fuel on board is not enough for this plan.',
  },
  // The forecast line of the settings.
  forecast: {
    title: 'Weather forecast',
    text: 'The forecast from Open-Meteo for the waypoints of the route: wind and temperature at the altitude of each waypoint and the mean sea-level pressure as QNH, for the planned time there. It is fetched when the route, the altitudes or the date change, and again when it is older than an hour. Where you enter a value at a waypoint, yours is used; where neither is there, the legs fly in calm air of the standard atmosphere. The automatic forecast can be switched off in the settings.',
  },
  // The Frequencies tab.
  freqSection: {
    title: 'Frequency section',
    text: 'One column of the frequency box on the sheet, with its title. The title of the departure, destination and alternate sections follows the Flight tab when empty. Add sections for stations en route and remove the ones you do not need.',
  },
  // The aircraft dialog.
  acRegistration: {
    title: 'Registration',
    text: 'Printed in the header of the sheet, and the name of the aircraft in the lists.',
  },
  acType: {
    title: 'Type',
    text: 'The type designator, like C172 or PA28, printed on the sheet.',
  },
  acFuelUnit: {
    title: 'Fuel unit',
    text: 'US gallons or litres. The fuel flow and every fuel figure of the navlogs that use this aircraft are in this unit.',
  },
  acCruiseCas: {
    title: 'Cruise CAS (kt)',
    text: 'The calibrated airspeed in cruise: the indicated airspeed corrected with the table in the flight manual. Every leg that does not climb is flown at it.',
  },
  acClimbCas: {
    title: 'Climb CAS (kt)',
    text: 'The calibrated airspeed in the climb. The climbing part of a leg is flown at it.',
  },
  acClimbRate: {
    title: 'Rate of climb (ft/min)',
    text: 'At the climb CAS. It decides how long a climb takes, and so how much of a leg is flown at the climb CAS, and warns when a leg is too short for its climb. 0 switches the check off.',
  },
  acDescentRate: {
    title: 'Rate of descent (ft/min)',
    text: 'The planned rate of descent. It warns when a leg is too short for its descent. 0 switches the check off.',
  },
  acFuelFlow: {
    title: 'Fuel flow (per hour)',
    text: 'The fuel flow in cruise, in the fuel unit. Every leg and the fuel plan use it, unless a leg has a fuel flow of its own.',
  },
  acDeviationCard: {
    title: 'Compass deviation card',
    text: 'The correction card next to the compass in the aircraft: for each magnetic heading, the compass heading to steer. Headings in between are interpolated. Leave it as it is if you have no card; it then adds nothing.',
  },
  acNotes: { title: 'Notes', text: 'For yourself. Not printed.' },
} satisfies Record<string, HelpText>;

export type HelpKey = keyof typeof HELP;

/** What `legHelp` needs besides the leg: the navlog and the aircraft the leg was computed with. */
export interface LegContext {
  /** The weather information of the waypoints, from `compute`, for where each value came from. */
  weatherInfo?: WaypointWeatherInfo[];
  navlog: Navlog;
  aircraft: Aircraft | undefined;
}

const num = (x: number, digits = 0) => round(x, digits).toString();
const ew = (variationEast: number) =>
  `${num(Math.abs(variationEast), 1)}°${variationEast < 0 ? 'W' : 'E'}`;
const isTyped = (x: number | undefined): x is number => x !== undefined;

/** The columns of a leg row that `legHelp` explains. */
export type LegValue =
  | 'tc'
  | 'alt'
  | 'wind'
  | 'temp'
  | 'qnh'
  | 'cas'
  | 'tas'
  | 'wca'
  | 'th'
  | 'var'
  | 'mh'
  | 'dev'
  | 'ch'
  | 'dist'
  | 'rem'
  | 'gs'
  | 'ete'
  | 'eta'
  | 'ff'
  | 'fuel'
  | 'fuelRem';

/**
 * The values of one leg, each explained with the inputs it came from, by column key. The texts
 * use the same rounding as the table so that the numbers in them match what is shown.
 */
export function legHelp(
  leg: Leg,
  { navlog, aircraft, weatherInfo }: LegContext,
): Record<LegValue, string> {
  const unit = aircraft?.fuelUnit ?? 'gal';
  const reg = aircraft?.registration || 'the aircraft';
  const from = leg.from.name || 'the waypoint';
  const to = leg.to.name || 'the next waypoint';
  const last = navlog.waypoints[navlog.waypoints.length - 1]?.name || 'the last waypoint';
  const wps = navlog.waypoints;
  const w = leg.weather;
  const pa = pressureAltitude(leg.altitudeMean, w.qnh);
  const mean = Math.round(leg.altitudeMean);

  // Where a weather value came from: entered or forecast at both ends, interpolated, or the default.
  type Kind = 'wind' | 'temp' | 'qnh';
  const typedSource = (wp: Navlog['waypoints'][number], kind: Kind): WeatherSource =>
    (
      kind === 'wind'
        ? isTyped(wp.weather.windDir) || isTyped(wp.weather.windSpeed)
        : isTyped(wp.weather[kind])
    )
      ? 'entered'
      : 'none';
  const sourceAt = (wp: Navlog['waypoints'][number], kind: Kind): WeatherSource =>
    weatherInfo?.[wps.indexOf(wp)]?.source[kind] ?? typedSource(wp, kind);
  const timeAt = (wp: Navlog['waypoints'][number]) => weatherInfo?.[wps.indexOf(wp)]?.time;
  const forecastAt = (name: string, wp: Navlog['waypoints'][number]) => {
    const t = timeAt(wp);
    return `the forecast at ${name}${t ? ` for ${utcClock(t)} UTC` : ''}`;
  };
  const source = (kind: Kind, dflt: string) => {
    const a = sourceAt(leg.from, kind);
    const b = sourceAt(leg.to, kind);
    if (a === 'entered' && b === 'entered') return 'as entered at both waypoints of the leg';
    if (a === 'forecast' && b === 'forecast')
      return `from ${forecastAt(from, leg.from)} and ${forecastAt(to, leg.to)}`;
    if (a !== 'none' && b !== 'none')
      return `${a === 'entered' ? `as entered at ${from}` : `from ${forecastAt(from, leg.from)}`} and ${b === 'entered' ? `as entered at ${to}` : forecastAt(to, leg.to)}`;
    if (wps.some((wp) => sourceAt(wp, kind) !== 'none'))
      return 'interpolated along the route from the waypoints where it is entered or forecast';
    return dflt;
  };
  const tempAny = wps.some((wp) => sourceAt(wp, 'temp') !== 'none');
  const isa = isaTemp(leg.altitudeMean);

  const out = {} as Record<LegValue, string>;
  out.tc =
    leg.distance > 0
      ? `${fmtHeading(leg.tc)}° true from ${from} to ${to}: the straight line on the map.`
      : `${from} and ${to} are at the same place, so the leg has no course.`;

  const change = leg.altitudeTo - leg.altitudeFrom;
  if (leg.altitudeWarning) out.alt = altitudeWarningText(leg);
  else if (change === 0) out.alt = `Level at ${leg.altitudeFrom} ft from ${from} to ${to}.`;
  else {
    const verb = change > 0 ? 'Climb' : 'Descent';
    const rate = change > 0 ? aircraft?.climbRate : aircraft?.descentRate;
    const head = `${verb} from ${leg.altitudeFrom} to ${leg.altitudeTo} ft, ${Math.abs(change)} ft.`;
    if (rate && rate > 0) {
      const minutes = Math.abs(change) / rate;
      out.alt = `${head} At ${rate} ft/min it takes ${num(minutes, 1)} min, ${num((minutes / 60) * leg.gs, 1)} NM of the leg's ${num(leg.distance, 1)}.`;
    } else out.alt = head;
  }

  out.wind =
    source('wind', '') === ''
      ? 'Calm: no wind is entered at any waypoint and no forecast applies.'
      : `From ${fmtHeading(w.windDir)}° true at ${Math.round(w.windSpeed)} kt at the middle of the leg, ${source('wind', '')}.`;
  out.temp = `${Math.round(w.temp)} °C at ${mean} ft, the mean altitude of the leg: ISA ${fmtSigned(w.temp - isa)} (ISA is ${Math.round(isa)} °C there). ${
    tempAny
      ? `Taken from the entries with the ISA lapse rate, ${source('temp', '')}.`
      : 'No temperature is entered or forecast, so ISA.'
  }`;
  out.qnh = `${Math.round(w.qnh)} hPa, ${source('qnh', 'the standard atmosphere, as nothing is entered or forecast')}. With it, ${mean} ft is a pressure altitude of ${Math.round(pa)} ft (${Math.round(ISA_PRESSURE)} hPa would be standard).`;

  const cas = Math.round(leg.cas);
  if (isTyped(leg.from.casOverride))
    out.cas = `${cas} kt, typed for this leg. The aircraft would give ${Math.round(leg.casDerived)} kt; clear the field to use that.`;
  else if (!aircraft)
    out.cas = `${cas} kt, the default without an aircraft. Pick one in the toolbar to use its speeds.`;
  else if (change > 0 && aircraft.climbRate > 0 && leg.distance > 0) {
    const climbNm = Math.min(
      leg.distance,
      (change / aircraft.climbRate) * (aircraft.climbCas / 60),
    );
    out.cas =
      climbNm >= leg.distance
        ? `${cas} kt, the climb CAS of ${reg}: the whole leg is climbing.`
        : `${cas} kt: the climb CAS of ${aircraft.climbCas} kt for the first ${num(climbNm, 1)} NM of the climb and the cruise CAS of ${aircraft.cruiseCas} kt for the other ${num(leg.distance - climbNm, 1)} NM, weighted by distance.`;
  } else out.cas = `${cas} kt, the cruise CAS of ${reg}. Type a value to use another on this leg.`;

  out.tas = `${Math.round(leg.tas)} kt: CAS ${cas} kt at a pressure altitude of ${Math.round(pa)} ft and ${Math.round(w.temp)} °C. The air there has ${num(densityRatio(pa, w.temp) * 100)} % of the density at sea level in ISA, and TAS = CAS / √(density ratio).`;

  const wca = Math.round(leg.wca);
  out.wca =
    wca === 0
      ? `No correction: the wind from ${fmtHeading(w.windDir)}° is along the course of ${fmtHeading(leg.tc)}°, or calm.`
      : `${fmtSigned(leg.wca)}°: turn ${Math.abs(wca)}° to the ${wca < 0 ? 'left' : 'right'} into the wind from ${fmtHeading(w.windDir)}° at ${Math.round(w.windSpeed)} kt to hold the course of ${fmtHeading(leg.tc)}° at ${Math.round(leg.tas)} kt.`;
  out.th = `${fmtHeading(leg.th)}° = TC ${fmtHeading(leg.tc)}° ${wca < 0 ? '−' : '+'} WCA ${Math.abs(wca)}°.`;

  const east = -leg.variation;
  if (isTyped(leg.from.variationOverride)) {
    const model = magneticVariation(
      rhumbMidpoint(leg.from, leg.to),
      new Date(navlog.date || Date.now()),
    );
    out.var = `${ew(east)}, typed for this leg and applied as ${fmtSigned(leg.variation)}° to the heading. The World Magnetic Model gives ${ew(model)} here; clear the field to use it.`;
  } else
    out.var = `${ew(east)} at the middle of the leg on ${navlog.date || 'today'}, from the World Magnetic Model. Applied as ${fmtSigned(leg.variation)}° to the heading: east is least, west is best.`;
  out.mh = `${fmtHeading(leg.mh)}° = TH ${fmtHeading(leg.th)}° ${leg.variation < 0 ? '−' : '+'} ${num(Math.abs(leg.variation), 1)}° (variation ${ew(east)}).`;

  const dev = Math.round(leg.deviation);
  const card = aircraft?.deviationCard ?? [];
  if (!aircraft) out.dev = '+0: no aircraft selected, so no deviation card.';
  else if (card.every((c, i) => c === CARD_HEADINGS[i]))
    out.dev = `+0: the deviation card of ${reg} has no corrections.`;
  else {
    const a = Math.floor((((leg.mh % 360) + 360) % 360) / 30) % 12;
    const b = (a + 1) % 12;
    const entry = (i: number) =>
      `${fmtHeading(CARD_HEADINGS[i]!)} → ${fmtHeading(card[i] ?? CARD_HEADINGS[i]!)}`;
    out.dev = `${fmtSigned(leg.deviation)}° for MH ${fmtHeading(leg.mh)}°, interpolated between the card entries ${entry(a)} and ${entry(b)} of ${reg}.`;
  }
  out.ch = `${fmtHeading(leg.ch)}° = MH ${fmtHeading(leg.mh)}° ${dev < 0 ? '−' : '+'} deviation ${Math.abs(dev)}°. The heading to steer on the compass.`;

  out.dist = `${num(leg.distance, 1)} NM from ${from} to ${to}. ${num(leg.distanceBefore, 1)} NM of the route lie before this leg.`;
  out.rem = `${num(leg.remainingDistance, 1)} NM still to fly from ${to} to ${last}.`;
  const along = Math.round(leg.tas - leg.gs);
  out.gs = `${Math.round(leg.gs)} kt over the ground: TAS ${Math.round(leg.tas)} kt ${
    along === 0
      ? 'with no wind along the course'
      : along > 0
        ? `less ${along} kt of headwind`
        : `plus ${-along} kt of tailwind`
  }.`;
  out.ete =
    leg.gs > 0
      ? `${num(leg.ete, 1)} min: ${num(leg.distance, 1)} NM at ${Math.round(leg.gs)} kt.`
      : 'No ground speed, so no time.';
  const arrival = timeAt(leg.to);
  out.eta = `${formatMinutes(leg.eteCumulative)} after take-off at ${to}: the times of the legs up to here added up.${arrival ? ` ${utcClock(arrival)} UTC with the ETD of ${navlog.etd}.` : ''}`;

  const ff = num(leg.fuelFlow, 1);
  if (isTyped(leg.from.fuelFlowOverride))
    out.ff =
      `${ff} ${unit}/h, typed for this leg. ${aircraft ? `The cruise flow of ${reg} is ${aircraft.fuelFlow} ${unit}/h; clear the field to use it.` : ''}`.trim();
  else if (!aircraft) out.ff = 'No aircraft selected, so no fuel flow. Pick one in the toolbar.';
  else
    out.ff = `${ff} ${unit}/h, the cruise fuel flow of ${reg}. Type a value to use another on this leg.`;
  out.fuel = `${num(leg.fuel, 1)} ${unit}: ${num(leg.ete, 1)} min at ${ff} ${unit}/h.`;
  const used = navlog.fuelOnBoard - navlog.taxiFuel - leg.remainingFuel;
  out.fuelRem =
    navlog.fuelOnBoard > 0
      ? `${num(leg.remainingFuel, 1)} ${unit} left at ${to}: ${num(navlog.fuelOnBoard, 1)} on board, less ${num(navlog.taxiFuel, 1)} for taxi and ${num(used, 1)} for the legs up to here.`
      : `${num(leg.remainingFuel, 1)} ${unit}: no fuel on board is entered yet. Enter it in the Fuel tab, with the taxi fuel.`;
  return out;
}
