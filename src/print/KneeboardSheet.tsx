import { Fragment, type CSSProperties } from 'react';
import { fmtHeading, formatMinutes, round, type Leg } from '../model/compute';
import { callsign, departureName, destinationName } from '../model/endpoints';
import { sectionTitle } from '../model/frequencies';
import './kneeboard.css';
import type { SheetProps } from './layout';

const n1 = (x: number) => round(x, 1).toFixed(1);
/** Leg distance: one decimal only where it matters. */
const fmtDistance = (nm: number) => (nm < 10 ? n1(nm) : Math.round(nm).toString());
/** Leg time in minutes: whole minutes, one decimal on very short legs. */
const fmtLegTime = (min: number) => (min < 5 ? n1(min) : Math.round(min).toString());

/** Height in mm the route strip may use before the sheet outgrows the page. */
const STRIP_BUDGET_MM = 154;
/** Below this row height a waypoint's note moves beside its name instead of under it. */
const DENSE_BELOW_MM = 6.5;
const rowHeight = (waypoints: number) =>
  Math.min(12, Math.max(4.6, STRIP_BUDGET_MM / Math.max(1, 2 * waypoints - 1)));

/**
 * The navigation log for use in flight, on A4 landscape folded to A5: the route as a strip of
 * waypoints and legs on the left half; what is written down and looked up on the right half.
 * Only what is needed in the air is printed; the planning values stay on the classic form.
 */
export function KneeboardSheet({ navlog, aircraft, computed }: SheetProps) {
  const f = computed.fuel;
  const wps = navlog.waypoints;
  const legs = computed.legs;
  const sign = callsign(navlog, aircraft);
  const acLine = [aircraft?.type, aircraft?.registration !== sign && aircraft?.registration]
    .filter(Boolean)
    .join(' · ');
  const takeoffFuel = f.onBoard - f.taxi;
  const endurance = f.flow > 0 && takeoffFuel > 0 ? (takeoffFuel / f.flow) * 60 : null;
  const h = rowHeight(wps.length);

  return (
    <div className="sheet kb">
      <section className="kb-panel">
        <header className="kb-head">
          <div className="kb-callsign">{sign || ' '}</div>
          <div className="kb-route">
            <div className="kb-route-names">
              {departureName(navlog)} <Arrow dir="level" /> {destinationName(navlog)}
            </div>
            <div className="kb-route-sub">
              {[navlog.title, navlog.date, navlog.etd && `ETD ${navlog.etd} Z`, acLine]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
        </header>

        <div
          className={`kb-strip${h < DENSE_BELOW_MM ? ' dense' : ''}`}
          style={{ '--kb-h': `${h.toFixed(2)}mm` } as CSSProperties}
        >
          <div className="kb-wp kb-colhead">
            <span />
            <span className="left">Waypoint</span>
            <span>VOR</span>
            <span>T+</span>
            <span>ETA</span>
            <span>ATA</span>
            <span>Fuel {f.unit}</span>
          </div>
          {wps.map((wp, i) => {
            const legIn = legs[i - 1];
            const legOut = legs[i];
            const first = i === 0;
            const last = i === wps.length - 1;
            return (
              <Fragment key={wp.id}>
                <div className="kb-wp">
                  <span className={`kb-rail${first ? ' first' : ''}${last ? ' last' : ''}`}>
                    <i />
                  </span>
                  <span className="kb-name">
                    <b>{wp.name}</b>
                    {wp.note && <small>{wp.note}</small>}
                  </span>
                  <span className="kb-vor">
                    <b>{wp.vorIdent}</b>
                    <small>{wp.vorFreq}</small>
                  </span>
                  <span className="kb-tplus">
                    {legIn ? formatMinutes(legIn.eteCumulative) : ''}
                  </span>
                  <span className={`kb-write${first ? ' off' : ''}`} />
                  <span className="kb-write">
                    {first && <em>T/O</em>}
                    {last && !first && <em>LDG</em>}
                  </span>
                  <span className="kb-fuel">{n1(legIn ? legIn.remainingFuel : takeoffFuel)}</span>
                </div>
                {legOut && <LegRow leg={legOut} />}
              </Fragment>
            );
          })}
          {wps.length === 0 && <div className="kb-empty">No waypoints yet.</div>}
        </div>

        <div className="kb-totals">
          <span>Trip</span>
          <b>{Math.round(computed.totalDistance)} NM</b>
          <b>{formatMinutes(computed.totalTime)} h</b>
          <b>
            {n1(computed.totalFuel)} {f.unit}
          </b>
          {computed.extra.distance > 0 && (
            <span className="kb-totals-extra">
              + {Math.round(computed.extra.distance)} NM add. distance:{' '}
              {formatMinutes(computed.grandTotal.time)} h · {n1(computed.grandTotal.fuel)} {f.unit}
            </span>
          )}
        </div>
      </section>

      <section className="kb-panel">
        <div className="kb-fields">
          <Airfield
            kind="Departure"
            name={departureName(navlog)}
            elevation={navlog.fieldElevationDeparture}
          />
          <Airfield
            kind="Destination"
            name={destinationName(navlog)}
            elevation={navlog.fieldElevationDestination}
          />
        </div>

        <div className="kb-box">
          <div className="kb-title">Frequencies</div>
          <div className="kb-freqs">
            {navlog.frequencySections.map((section) => (
              <div key={section.id} className="kb-freq-section">
                <div className="kb-freq-title">{sectionTitle(section, navlog)}</div>
                {section.frequencies.map((fr, i) => (
                  <div key={i} className="kb-freq">
                    <span>{fr.label}</span>
                    <b>{fr.value}</b>
                  </div>
                ))}
                {/* Room for one more by hand, two where nothing is planned. */}
                <div className="kb-freq blank" />
                {section.frequencies.length === 0 && <div className="kb-freq blank" />}
              </div>
            ))}
          </div>
        </div>

        <div className="kb-box">
          <div className="kb-title">Fuel</div>
          <div className="kb-stats">
            <Stat label="At take-off" value={n1(takeoffFuel)} unit={f.unit} />
            <Stat
              label="Endurance"
              value={endurance === null ? '–' : formatMinutes(endurance)}
              unit="h"
              strong
            />
            <Stat label="Trip" value={n1(f.trip)} unit={f.unit} />
            <Stat
              label={navlog.alternate ? `Altn ${navlog.alternate}` : 'Alternate'}
              value={n1(f.alternate)}
              unit={f.unit}
            />
            <Stat
              label={`Reserve ${navlog.reserveMinutes} min`}
              value={n1(f.reserve)}
              unit={f.unit}
            />
            <Stat label="Spare" value={n1(f.margin)} unit={f.unit} />
          </div>
          <div className="kb-cells kb-checks">
            <div className="kb-cells-label">
              Fuel checks
              <small>time / qty</small>
            </div>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="kb-cell" />
            ))}
          </div>
        </div>

        <div className="kb-cells kb-times">
          {['Block off', 'Block on', 'Hobbs out', 'Hobbs in', 'Landings'].map((label) => (
            <div key={label} className="kb-cell">
              <em>{label}</em>
            </div>
          ))}
        </div>

        <div className="kb-box kb-notes">
          <div className="kb-squawk">
            <em>Squawk</em>
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="kb-title">Clearances &amp; notes</div>
          {navlog.notes && <div className="kb-notes-text">{navlog.notes}</div>}
        </div>

        <footer className="kb-foot">
          <span>
            Emergency <b>121.500</b> · <b>7700</b>
          </span>
          <span>
            Radio failure <b>7600</b>
          </span>
          <span>
            Unlawful interference <b>7500</b>
          </span>
        </footer>
      </section>
    </div>
  );
}

/**
 * The leg between two waypoints: the heading to steer first, the true course beside it to find
 * the reference points on the track when the heading is off, then what to expect on the way.
 */
function LegRow({ leg }: { leg: Leg }) {
  const change = leg.altitudeTo - leg.altitudeFrom;
  return (
    <div className="kb-leg">
      <span className="kb-rail line" />
      <div className="kb-leg-band">
        <span className="kb-hdg">
          <em>HDG</em>
          <b>{fmtHeading(leg.ch)}°</b>
        </span>
        <span className="kb-tc">
          <em>TC</em>
          <b>{fmtHeading(leg.tc)}°</b>
        </span>
        <span className="kb-alt">
          {change !== 0 && <Arrow dir={change > 0 ? 'up' : 'down'} />}
          <b>{Math.round(leg.altitudeTo)}</b>
          <em>ft</em>
        </span>
        <span>
          <b>{fmtDistance(leg.distance)}</b>
          <em>NM</em>
        </span>
        <span>
          <b>{fmtLegTime(leg.ete)}</b>
          <em>min</em>
        </span>
        <span className="minor">
          <em>GS</em>
          {Math.round(leg.gs)}
        </span>
        <span className="minor">
          <em>W/V</em>
          {leg.weather.windSpeed >= 0.5
            ? `${fmtHeading(leg.weather.windDir)}/${Math.round(leg.weather.windSpeed)}`
            : 'calm'}
        </span>
      </div>
    </div>
  );
}

/** A box to write the airfield information into, as it is read on the ATIS. */
function Airfield({ kind, name, elevation }: { kind: string; name: string; elevation: string }) {
  return (
    <div className="kb-box kb-field">
      <div className="kb-title">
        <span>
          {kind}
          {name && <b> {name}</b>}
        </span>
        {elevation && <span className="kb-elev">Elev {elevation}</span>}
      </div>
      <div className="kb-field-grid">
        {['Info', 'RWY', 'QNH', 'Wind', 'Vis', 'Cloud'].map((label) => (
          <div key={label} className="kb-cell">
            <em>{label}</em>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat(props: { label: string; value: string; unit: string; strong?: boolean }) {
  return (
    <div className={`kb-stat${props.strong ? ' strong' : ''}`}>
      <em>{props.label}</em>
      <span>
        <b>{props.value}</b> {props.unit}
      </span>
    </div>
  );
}

/** Drawn rather than typed: the arrow glyphs are missing from many print fonts. */
function Arrow({ dir }: { dir: 'up' | 'down' | 'level' }) {
  const rotate = dir === 'up' ? -40 : dir === 'down' ? 40 : 0;
  return (
    <svg className="kb-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1.5 6h9M7 2.5 10.5 6 7 9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={`rotate(${rotate} 6 6)`}
      />
    </svg>
  );
}
