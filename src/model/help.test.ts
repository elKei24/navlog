import { describe, expect, it } from 'vitest';
import { identityCard } from '../nav/compass';
import { compute, fmtHeading, fmtSigned } from './compute';
import { newAircraft, newNavlog, newWaypoint } from './factory';
import { HELP, legHelp, type LegValue } from './help';

const aircraft = newAircraft({
  registration: 'OO-WAR',
  cruiseCas: 100,
  climbCas: 80,
  climbRate: 500,
  fuelFlow: 12,
  deviationCard: [2, 31, 60, 90, 120, 149, 179, 210, 240, 270, 300, 331],
});

const navlog = () =>
  newNavlog({
    date: '2026-04-11',
    aircraftId: aircraft.id,
    fuelOnBoard: 48,
    taxiFuel: 0.8,
    waypoints: [
      newWaypoint({
        name: 'LECN',
        lat: 40.2139,
        lon: 0.0733,
        altitude: 2000,
        weather: { windDir: 60, windSpeed: 10, temp: 17, qnh: 1013 },
      }),
      newWaypoint({ name: 'Embalse', lat: 40.2616, lon: -0.0955, altitude: 3000 }),
      newWaypoint({
        name: 'Lucena del Cid',
        lat: 40.1364,
        lon: -0.2847,
        altitude: 3000,
        weather: { windDir: 50, windSpeed: 8 },
      }),
    ],
  });

const VALUES: LegValue[] = [
  'tc',
  'alt',
  'wind',
  'temp',
  'qnh',
  'cas',
  'tas',
  'wca',
  'th',
  'var',
  'mh',
  'dev',
  'ch',
  'dist',
  'rem',
  'gs',
  'ete',
  'eta',
  'ff',
  'fuel',
  'fuelRem',
];

describe('HELP', () => {
  it('has a title and a text for every entry', () => {
    for (const [key, h] of Object.entries(HELP)) {
      expect(h.title, key).toBeTruthy();
      expect(h.text.length, key).toBeGreaterThan(20);
    }
  });
  it('has an entry for every leg value', () => {
    for (const v of VALUES) expect(HELP[v]).toBeDefined();
  });
});

describe('legHelp', () => {
  it('explains every value of a leg with the number the table shows', () => {
    const n = navlog();
    const c = compute(n, aircraft);
    const leg = c.legs[0]!;
    const h = legHelp(leg, { navlog: n, aircraft });
    for (const v of VALUES) expect(h[v], v).toBeTruthy();
    expect(h.tc).toContain(`${fmtHeading(leg.tc)}° true from LECN to Embalse`);
    expect(h.tas).toMatch(new RegExp(`^${Math.round(leg.tas)} kt: CAS ${Math.round(leg.cas)} kt`));
    expect(h.th).toBe(
      `${fmtHeading(leg.th)}° = TC ${fmtHeading(leg.tc)}° + WCA ${Math.round(leg.wca)}°.`,
    );
    expect(h.ch).toContain(`MH ${fmtHeading(leg.mh)}°`);
    expect(h.eta).toContain('after take-off at Embalse');
    expect(h.rem).toContain('to Lucena del Cid');
    expect(h.fuelRem).toContain('48 on board, less 0.8 for taxi');
  });
  it('tells a climb from a level leg and the share flown at climb speed', () => {
    const n = navlog();
    const c = compute(n, aircraft);
    const climb = legHelp(c.legs[0]!, { navlog: n, aircraft });
    expect(climb.alt).toMatch(
      /^Climb from 2000 to 3000 ft, 1000 ft\. At 500 ft\/min it takes 2 min/,
    );
    expect(climb.cas).toContain('climb CAS of 80 kt for the first');
    const level = legHelp(c.legs[1]!, { navlog: n, aircraft });
    expect(level.alt).toBe('Level at 3000 ft from Embalse to Lucena del Cid.');
    expect(level.cas).toBe(
      '100 kt, the cruise CAS of OO-WAR. Type a value to use another on this leg.',
    );
  });
  it('says where the weather came from', () => {
    const n = navlog();
    const c = compute(n, aircraft);
    const first = legHelp(c.legs[0]!, { navlog: n, aircraft });
    expect(first.wind).toContain('interpolated along the route');
    expect(first.qnh).toContain('interpolated along the route');
    expect(first.temp).toContain('ISA lapse rate');
    n.waypoints[1]!.weather = { windDir: 60, windSpeed: 10 };
    const both = legHelp(compute(n, aircraft).legs[0]!, { navlog: n, aircraft });
    expect(both.wind).toContain('as entered at both waypoints');
    const bare = newNavlog({ waypoints: n.waypoints.map((w) => ({ ...w, weather: {} })) });
    const dflt = legHelp(compute(bare, aircraft).legs[0]!, { navlog: bare, aircraft });
    expect(dflt.wind).toContain('the default wind of the Weather tab');
    expect(dflt.temp).toContain('No temperature is entered, so ISA');
    expect(dflt.qnh).toContain('the default QNH of the Weather tab');
  });
  it('names the overrides and what they replace', () => {
    const n = navlog();
    n.waypoints[0]!.casOverride = 90;
    n.waypoints[0]!.variationOverride = -3;
    n.waypoints[0]!.fuelFlowOverride = 15;
    const leg = compute(n, aircraft).legs[0]!;
    const h = legHelp(leg, { navlog: n, aircraft });
    expect(h.cas).toContain('90 kt, typed for this leg');
    expect(h.cas).toContain(`${Math.round(leg.casDerived)} kt`);
    expect(h.var).toContain('3°W, typed for this leg and applied as +3°');
    expect(h.var).toMatch(/World Magnetic Model gives 1\.\d°E here/);
    expect(h.ff).toBe(
      '15 gal/h, typed for this leg. The cruise flow of OO-WAR is 12 gal/h; clear the field to use it.',
    );
  });
  it('explains the deviation from the card entries around the heading', () => {
    const n = navlog();
    const leg = compute(n, aircraft).legs[0]!;
    const h = legHelp(leg, { navlog: n, aircraft });
    expect(h.dev).toContain(`${fmtSigned(leg.deviation)}° for MH ${fmtHeading(leg.mh)}°`);
    expect(h.dev).toMatch(/between the card entries \d{3} → \d{3} and \d{3} → \d{3} of OO-WAR/);
    const plain = { ...aircraft, deviationCard: identityCard() };
    expect(legHelp(compute(n, plain).legs[0]!, { navlog: n, aircraft: plain }).dev).toBe(
      '+0: the deviation card of OO-WAR has no corrections.',
    );
  });
  it('points to the aircraft and the fuel when they are missing', () => {
    const n = newNavlog({ waypoints: navlog().waypoints });
    const h = legHelp(compute(n, undefined).legs[0]!, { navlog: n, aircraft: undefined });
    expect(h.cas).toContain('the default without an aircraft');
    expect(h.dev).toBe('+0: no aircraft selected, so no deviation card.');
    expect(h.ff).toContain('No aircraft selected');
    expect(h.fuelRem).toContain('no fuel on board is entered yet');
  });
});
