import { Fragment, useLayoutEffect, useRef } from 'react';
import { fmtHeading, fmtSigned, round, type Computed } from '../model/compute';
import { callsign } from '../model/endpoints';
import { KIND_LABEL, sectionTitle } from '../model/frequencies';
import type { FrequencySection, Navlog } from '../model/types';
import './classic.css';
import type { SheetProps } from './layout';

const kft = (ft: number) => (ft / 1000).toFixed(1);
const n1 = (x: number) => round(x, 1).toFixed(1);
const n2 = (x: number) => round(x, 2).toFixed(2);

/** The navigation log laid out like the paper form, for printing on A4 landscape. */
export function ClassicSheet({ navlog, aircraft, computed }: SheetProps) {
  const f = computed.fuel;
  const unit = f.unit;
  const wps = navlog.waypoints;
  const legs = computed.legs;
  const fuelCell = (x: number) => `${n1(x)} ${unit}`;
  // The frequency box has two columns; sections are laid out in pairs, each pair with at least two lines to write on.
  const sectionPairs: [FrequencySection, FrequencySection | undefined][] = [];
  navlog.frequencySections.forEach((section, i) => {
    if (i % 2 === 0) sectionPairs.push([section, navlog.frequencySections[i + 1]]);
  });

  const logRef = useRef<HTMLTableElement>(null);
  useFitCheckPoints(logRef, wps.map((wp) => `${wp.name}\n${wp.note}`).join('\n'));

  return (
    <div className="sheet classic">
      <table className="sheet-head">
        <tbody>
          <tr>
            <th>Name:</th>
            <td colSpan={3}>{navlog.pilot}</td>
            <th>Date:</th>
            <td>
              {[navlog.date, navlog.etd && `ETD ${navlog.etd} Z`].filter(Boolean).join(' · ')}
            </td>
            <th>A/C Registration:</th>
            <td>{aircraft?.registration}</td>
            <th>Call Sign:</th>
            <td>{callsign(navlog, aircraft)}</td>
            <th>Sign:</th>
            <td />
          </tr>
          <tr>
            <th>Oil level:</th>
            <td />
            <th>Block out:</th>
            <td className="z">Z</td>
            <th>Block in:</th>
            <td className="z">Z</td>
            <th>Hobbs out:</th>
            <td />
            <th>Hobbs in:</th>
            <td />
            <th>Landings:</th>
            <td />
          </tr>
        </tbody>
      </table>
      <div className="sheet-head2">
        <table className="sheet-fuel">
          <tbody>
            <tr>
              <th>Taxi Fuel:</th>
              <td>{fuelCell(f.taxi)}</td>
              <th>Reserve Fuel:</th>
              <td>{fuelCell(f.reserve)}</td>
            </tr>
            <tr>
              <th>Trip Fuel:</th>
              <td>{fuelCell(f.trip)}</td>
              <th>Add. Dist. Fuel:</th>
              <td>{fuelCell(f.extra)}</td>
            </tr>
            <tr>
              <th>Cont Fuel:</th>
              <td>{fuelCell(f.contingency)}</td>
              <th>Total Req Fuel:</th>
              <td>{fuelCell(f.required)}</td>
            </tr>
            <tr>
              <th>Alt Fuel:</th>
              <td>{fuelCell(f.alternate)}</td>
              <th>Fuel on Board:</th>
              <td>{fuelCell(f.onBoard)}</td>
            </tr>
          </tbody>
        </table>
        <div className="sheet-info">
          <div className="sheet-info-row">
            <span>
              <b>Alt:</b> {navlog.alternate}
            </span>
            <span>
              <b>Add. distance:</b> {navlog.extraDistance ? `${navlog.extraDistance} NM` : '–'}
            </span>
            <span>
              <b>RoC:</b> {computed.climbNote}
            </span>
          </div>
          <div className="sheet-notes">
            <b>Notes:</b> {navlog.notes}
          </div>
        </div>
      </div>

      <div className="sheet-body">
        <table className="sheet-log" ref={logRef}>
          <colgroup>
            <col className="col-fix" />
            <col className="col-vor" />
            <col className="col-crs" />
            <col className="col-alt" />
            <col className="col-dir" />
            <col className="col-vel" />
            <col className="col-cas" />
            <col className="col-hdg" />
            <col className="col-hdg" />
            <col className="col-hdg" />
            <col className="col-ch" />
            <col className="col-dist" />
            <col className="col-gs" />
            <col className="col-ete" />
            <col className="col-eta" />
            <col className="col-fuel" />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={4}>
                Check Points
                <br />
                (Fixes)
              </th>
              <th>VOR</th>
              <th rowSpan={4}>
                Course
                <br />
                (Route)
              </th>
              <th rowSpan={4}>Altitude</th>
              <th colSpan={2}>Wind</th>
              <th>CAS</th>
              <th rowSpan={2}>TC</th>
              <th rowSpan={2}>TH</th>
              <th rowSpan={2}>MH</th>
              <th rowSpan={4}>CH</th>
              <th>Dist.</th>
              <th>GS</th>
              <th colSpan={2}>Time Off</th>
              <th>GPH</th>
            </tr>
            <tr>
              <th>Ident</th>
              <th rowSpan={2}>Dir.</th>
              <th rowSpan={2}>Vel.</th>
              <th rowSpan={2}>
                {aircraft ? (
                  <>
                    {aircraft.cruiseCas}
                    <br />
                    climb {aircraft.climbCas}
                  </>
                ) : (
                  ''
                )}
              </th>
              <th>Leg</th>
              <th rowSpan={2}>Est.</th>
              <th colSpan={2} className="blank" />
              <th>{f.flow}</th>
            </tr>
            <tr>
              <th rowSpan={2}>Freq.</th>
              <th rowSpan={2}>
                <small>−L / +R</small>
                <br />
                WCA
              </th>
              <th rowSpan={2}>
                <small>−E / +W</small>
                <br />
                Var.
              </th>
              <th rowSpan={2}>± Dev.</th>
              <th rowSpan={2}>Rem.</th>
              <th rowSpan={2}>ETE</th>
              <th rowSpan={2}>ETA</th>
              <th rowSpan={2}>Fuel</th>
            </tr>
            <tr>
              <th colSpan={2}>Temp</th>
              <th>TAS</th>
              <th>Act.</th>
            </tr>
          </thead>
          <tbody>
            {wps.map((wp, i) => {
              const legIn = legs[i - 1];
              const legOut = legs[i];
              return (
                <Fragment key={wp.id}>
                  <tr>
                    <td rowSpan={2} className="c-fix fix">
                      <div>{wp.name}</div>
                      {wp.note && <small>{wp.note}</small>}
                    </td>
                    <td className="c-vor">{wp.vorIdent}</td>
                    {i === 0 ? (
                      <>
                        <td className="blank-top" colSpan={9} />
                        <td className="num total-cell">{Math.round(computed.totalDistance)}</td>
                        <td className="blank-top" />
                        <td className="hand">ATE</td>
                        <td className="hand">ATA</td>
                        <td className="num total-cell">{n1(f.onBoard - f.taxi)}</td>
                      </>
                    ) : (
                      <LegLine2 leg={legIn!} />
                    )}
                  </tr>
                  <tr>
                    <td className="c-vor">{wp.vorFreq}</td>
                    {legOut ? (
                      <LegLine1 leg={legOut} />
                    ) : (
                      <td colSpan={9} className="total-row">
                        <b>Total Trip »</b>
                      </td>
                    )}
                    {!legOut && (
                      <TotalCells
                        distance={computed.totalDistance}
                        time={computed.totalTime}
                        fuel={computed.totalFuel}
                      />
                    )}
                  </tr>
                </Fragment>
              );
            })}
            <tr className="totals">
              <td rowSpan={2} className="c-fix grey" />
              <td className="grey" />
              <td colSpan={9} className="total-row">
                <b>Add. distance »</b>
              </td>
              <TotalCells
                distance={computed.extra.distance}
                time={computed.extra.time}
                fuel={computed.extra.fuel}
              />
            </tr>
            <tr className="totals">
              <td className="grey" />
              <td colSpan={9} className="total-row">
                <b>Total »</b>
              </td>
              <TotalCells
                distance={computed.grandTotal.distance}
                time={computed.grandTotal.time}
                fuel={computed.grandTotal.fuel}
              />
            </tr>
          </tbody>
        </table>

        <div className="sheet-side">
          <table className="sheet-atis">
            <thead>
              <tr>
                <th colSpan={3} className="dark">
                  Airport &amp; ATIS Advisories
                </th>
              </tr>
              <tr>
                <th className="small-head">Departure</th>
                <th className="label-col" />
                <th className="small-head">Destination</th>
              </tr>
            </thead>
            <tbody>
              {['ATIS Code', 'Ceiling & Visibility', 'Wind', 'Altimeter', 'Approach', 'Runway'].map(
                (l) => (
                  <tr key={l}>
                    <td />
                    <th>{l}</th>
                    <td />
                  </tr>
                ),
              )}
              <tr>
                <td />
                <th>Time Check</th>
                <td />
              </tr>
            </tbody>
          </table>
          <table className="sheet-freq">
            <thead>
              <tr>
                <th colSpan={4} className="dark">
                  Frequencies
                </th>
              </tr>
            </thead>
            <tbody>
              {sectionPairs.map(([a, b], p) => (
                <Fragment key={a.id}>
                  <tr>
                    <th colSpan={2}>{printedTitle(a, navlog)}</th>
                    <th colSpan={2}>{b ? printedTitle(b, navlog) : ''}</th>
                  </tr>
                  {Array.from(
                    { length: Math.max(a.frequencies.length, b?.frequencies.length ?? 0, 2) },
                    (_, i) => {
                      const fa = a.frequencies[i];
                      const fb = b?.frequencies[i];
                      return (
                        <tr key={`${p}-${i}`}>
                          <td>{fa?.label}</td>
                          <td className="num">{fa?.value}</td>
                          <td>{fb?.label}</td>
                          <td className="num">{fb?.value}</td>
                        </tr>
                      );
                    },
                  )}
                </Fragment>
              ))}
              <tr className="elev">
                <th>Field Elev</th>
                <td>{navlog.fieldElevationDeparture}</td>
                <th>Field Elev</th>
                <td>{navlog.fieldElevationDestination}</td>
              </tr>
            </tbody>
          </table>
          <div className="sheet-side-notes">
            <b>Notes:</b>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Widest and narrowest check point column, and the room around the text in a cell, in mm. */
const FIX_MAX_MM = 34;
const FIX_MIN_MM = 22;
const FIX_PADDING_MM = 2.4;
/** Font scales to try, in order, on a check point that makes its row higher than the others. */
const FIX_SCALES = [0.95, 0.9, 0.85, 0.8, 0.75];

/**
 * Fits the check point column to its texts: as wide as the longest one, up to a maximum, where
 * they wrap. A check point that would then make its row higher than the form's two lines is set
 * in smaller type, down to a limit; below that the row grows. Measured in the browser, because
 * only it knows where the lines break. `texts` is what the result depends on.
 */
function useFitCheckPoints(ref: React.RefObject<HTMLTableElement | null>, texts: string) {
  useLayoutEffect(() => {
    const table = ref.current;
    const reference = table?.querySelector<HTMLElement>('.totals .c-fix');
    if (!table || !reference) return;
    const cells = [...table.querySelectorAll<HTMLElement>('td.fix')];
    const width = (el: Element) => el.getBoundingClientRect().width;
    const height = (el: Element) => el.getBoundingClientRect().height;

    for (const cell of cells) cell.style.removeProperty('--fix-scale');
    table.style.setProperty('--fix-width', `${FIX_MAX_MM}mm`);
    // Lengths are read in whatever the print view is zoomed to, so they are only compared
    // with each other: the column is FIX_MAX_MM wide at this point.
    table.classList.add('measuring');
    const mmPerPx = FIX_MAX_MM / width(reference);
    const widest = Math.max(0, ...cells.flatMap((cell) => [...cell.children].map(width)));
    table.classList.remove('measuring');
    const fit = Math.ceil((widest * mmPerPx + FIX_PADDING_MM) * 10) / 10;
    table.style.setProperty('--fix-width', `${Math.min(FIX_MAX_MM, Math.max(FIX_MIN_MM, fit))}mm`);

    table.classList.add('fitting');
    // The empty cell next to the totals is as high as a row is without long texts.
    const rowHeight = height(reference) + 1;
    for (const cell of cells) {
      for (const scale of FIX_SCALES) {
        if (height(cell) <= rowHeight) break;
        cell.style.setProperty('--fix-scale', String(scale));
      }
    }
    table.classList.remove('fitting');
    // `texts` is not read here but decides what the DOM that is measured looks like.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, texts]);
}

/** Upper line of a leg: course, altitude, wind, CAS, TC/TH/MH, CH, leg distance, GS, ETE, fuel. */
function LegLine1({ leg }: { leg: Computed['legs'][number] }) {
  const alt =
    leg.altitudeFrom === leg.altitudeTo ? (
      kft(leg.altitudeFrom)
    ) : (
      <>
        {kft(leg.altitudeFrom)}
        <br />
        {kft(leg.altitudeTo)}
      </>
    );
  return (
    <>
      <td rowSpan={2} className="num c-crs">
        {fmtHeading(leg.tc)}
      </td>
      <td rowSpan={2} className="num c-alt">
        {alt}
      </td>
      <td className="num">{fmtHeading(leg.weather.windDir)}</td>
      <td className="num">{Math.round(leg.weather.windSpeed)}</td>
      <td className="num">{Math.round(leg.cas)}</td>
      <td className="num">{fmtHeading(leg.tc)}</td>
      <td className="num">{fmtHeading(leg.th)}</td>
      <td className="num">{fmtHeading(leg.mh)}</td>
      <td rowSpan={2} className="num c-ch">
        <b>{fmtHeading(leg.ch)}</b>
      </td>
      <td className="num">{round(leg.distance, 1)}</td>
      <td className="num">{Math.round(leg.gs)}</td>
      <td className="num">{n1(leg.ete)}</td>
      <td className="hand" />
      <td className="num">{n2(leg.fuel)}</td>
    </>
  );
}

/** Lower line of a leg: temperature, TAS, WCA, variation, deviation, remaining distance and fuel. */
function LegLine2({ leg }: { leg: Computed['legs'][number] }) {
  return (
    <>
      <td colSpan={2} className="num">
        {Math.round(leg.weather.temp)}
      </td>
      <td className="num">{Math.round(leg.tas)}</td>
      <td className="num">{fmtSigned(leg.wca)}</td>
      <td className="num">{fmtSigned(leg.variation)}</td>
      <td className="num">{fmtSigned(leg.deviation)}</td>
      <td className="num">{Math.round(leg.remainingDistance)}</td>
      <td className="hand" />
      <td className="hand" />
      <td className="hand" />
      <td className="num">{n1(leg.remainingFuel)}</td>
    </>
  );
}

function TotalCells({ distance, time, fuel }: { distance: number; time: number; fuel: number }) {
  return (
    <>
      <td className="num total-cell">{n1(distance)}</td>
      <td className="grey" />
      <td className="num total-cell">{n1(time)}</td>
      <td className="grey" />
      <td className="num total-cell">{n1(fuel)}</td>
    </>
  );
}

const KIND_ABBREVIATION = { departure: 'Dep.', destination: 'Dest.', alternate: 'Alt.' };

/** Section header in the frequency box: the kind as a prefix, unless the title already says it. */
function printedTitle(section: FrequencySection, navlog: Navlog): string {
  const title = sectionTitle(section, navlog);
  if (section.kind === 'custom' || title === KIND_LABEL[section.kind]) return title;
  return `${KIND_ABBREVIATION[section.kind]} ${title}`;
}
