import { useEffect, useRef } from 'react';
import {
  altitudeWarningText,
  fmtHeading,
  fmtSigned,
  formatMinutes,
  round,
  type Computed,
  type Leg,
  type WaypointWeatherInfo,
} from '../model/compute';
import type { Aircraft, Navlog, Waypoint, WaypointWeather } from '../model/types';
import {
  effectiveAltitudes,
  insertWaypoint,
  moveWaypoint,
  removeWaypoint,
  reverseRoute,
  updateWaypoint,
} from '../model/waypoints';
import { HELP, legHelp, type HelpKey, type LegContext } from '../model/help';
import { NumField, TextField } from '../ui/fields';
import { Field, help, helpText, HelpIcon } from '../ui/help';
import { ForecastLine } from './ForecastLine';
import type { ForecastStatus } from './useForecast';

interface Props {
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  aircraftList: Aircraft[];
  computed: Computed;
  forecast: ForecastStatus;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (navlog: Navlog) => void;
}

/** The columns of the table. The help of a column is the entry of the same key in `HELP`. */
const COLUMNS: { key: string; label: string; help?: HelpKey }[] = [
  { key: 'checkpoint', label: 'Check point', help: 'checkpoint' },
  { key: 'vor', label: 'VOR', help: 'vor' },
  { key: 'tc', label: 'TC', help: 'tc' },
  { key: 'alt', label: 'Alt', help: 'alt' },
  { key: 'wind', label: 'Wind', help: 'wind' },
  { key: 'temp', label: 'Temp', help: 'temp' },
  { key: 'qnh', label: 'QNH', help: 'qnh' },
  { key: 'cas', label: 'CAS', help: 'cas' },
  { key: 'tas', label: 'TAS', help: 'tas' },
  { key: 'wca', label: 'WCA', help: 'wca' },
  { key: 'th', label: 'TH', help: 'th' },
  { key: 'var', label: 'Var', help: 'var' },
  { key: 'mh', label: 'MH', help: 'mh' },
  { key: 'dev', label: 'Dev', help: 'dev' },
  { key: 'ch', label: 'CH', help: 'ch' },
  { key: 'dist', label: 'Dist', help: 'dist' },
  { key: 'rem', label: 'Rem', help: 'rem' },
  { key: 'gs', label: 'GS', help: 'gs' },
  { key: 'ete', label: 'ETE', help: 'ete' },
  { key: 'eta', label: 'Σ', help: 'eta' },
  { key: 'ff', label: 'FF', help: 'ff' },
  { key: 'fuel', label: 'Fuel', help: 'fuel' },
  { key: 'fuelRem', label: 'Rem', help: 'fuelRem' },
  { key: 'actions', label: '' },
];

export function NavlogTable({
  navlog,
  aircraft,
  aircraftList,
  computed,
  forecast,
  selectedId,
  onSelect,
  onChange,
}: Props) {
  const wps = navlog.waypoints;
  const altitudes = effectiveAltitudes(wps);
  const unit = aircraft?.fuelUnit ?? 'gal';
  const update = (id: string, patch: Partial<Waypoint>) =>
    onChange(updateWaypoint(navlog, id, patch));
  const updateWeather = (wp: Waypoint, patch: Partial<WaypointWeather>) => {
    const weather: WaypointWeather = { ...wp.weather, ...patch };
    for (const k of Object.keys(weather) as (keyof WaypointWeather)[])
      if (weather[k] === undefined) delete weather[k];
    update(wp.id, { weather });
  };
  const addAtEnd = () => {
    const last = wps[wps.length - 1];
    const { navlog: next, waypoint } = insertWaypoint(
      navlog,
      wps.length,
      last ? { lat: last.lat + 0.05, lon: last.lon + 0.05 } : { lat: 40.5, lon: 0 },
    );
    onChange(next);
    onSelect(waypoint.id);
  };

  return (
    <>
      <div className="toolbar">
        <Field className="inline" label="Aircraft" help="aircraftPick">
          <select
            value={navlog.aircraftId ?? ''}
            onChange={(e) => onChange({ ...navlog, aircraftId: e.target.value || null })}
          >
            <option value="">— none —</option>
            {aircraftList.map((a) => (
              <option key={a.id} value={a.id}>
                {a.registration}
                {a.type ? ` (${a.type})` : ''}
              </option>
            ))}
          </select>
        </Field>
        {aircraft && (
          <span className="hint">
            CAS {aircraft.cruiseCas} / climb {aircraft.climbCas} kt · {aircraft.fuelFlow} {unit}/h ·
            RoC {computed.climbNote}
          </span>
        )}
        <span className="spacer" />
        <button
          type="button"
          onClick={() => onChange(reverseRoute(navlog))}
          disabled={wps.length < 2}
        >
          Reverse route
        </button>
        <button type="button" onClick={addAtEnd}>
          + Waypoint
        </button>
      </div>
      <ForecastLine navlog={navlog} computed={computed} forecast={forecast} />
      {computed.legs.some((l) => l.altitudeWarning) && (
        <ul className="warnings" role="status">
          {computed.legs.map(
            (leg, i) =>
              leg.altitudeWarning && (
                <li key={leg.from.id}>
                  <button type="button" onClick={() => onSelect(leg.from.id)}>
                    Leg {i + 1}
                  </button>{' '}
                  {altitudeWarningText(leg)}
                </li>
              ),
          )}
        </ul>
      )}
      <div className="navlog-table-wrap">
        <table className="navlog-table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} className={`col-${c.key}`} {...(c.help ? help(c.help) : {})}>
                  {c.help ? <span>{c.label}</span> : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {wps.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length} className="hint">
                  No waypoints yet. Click on the map or use “+ Waypoint”.
                </td>
              </tr>
            )}
            {wps.map((wp, i) => (
              <WaypointRows
                key={wp.id}
                wp={wp}
                index={i}
                count={wps.length}
                altitude={altitudes[i]!}
                leg={computed.legs[i]}
                info={computed.waypoints[i]!}
                context={{ navlog, aircraft, weatherInfo: computed.waypoints }}
                selected={wp.id === selectedId}
                onSelect={() => onSelect(wp.id)}
                onUpdate={(patch) => update(wp.id, patch)}
                onWeather={(patch) => updateWeather(wp, patch)}
                onMove={(d) => onChange(moveWaypoint(navlog, wp.id, d))}
                onRemove={() => {
                  onChange(removeWaypoint(navlog, wp.id));
                  if (wp.id === selectedId) onSelect(null);
                }}
              />
            ))}
          </tbody>
          {computed.legs.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={15} className="total-label" {...help('totalTrip')}>
                  Total trip
                </td>
                <td className="num">{round(computed.totalDistance, 1)}</td>
                <td />
                <td />
                <td className="num">{round(computed.totalTime, 1)}</td>
                <td className="num">{formatMinutes(computed.totalTime)}</td>
                <td />
                <td className="num">{round(computed.totalFuel, 1)}</td>
                <td />
                <td />
              </tr>
              <tr>
                <td colSpan={15} className="total-label" {...help('extraDistance')}>
                  <span className="inline-field">
                    Additional distance
                    <HelpIcon />{' '}
                    <NumField
                      value={navlog.extraDistance || undefined}
                      onCommit={(v) => onChange({ ...navlog, extraDistance: v ?? 0 })}
                      className="narrow"
                    />{' '}
                    NM
                  </span>
                </td>
                <td className="num">{round(computed.extra.distance, 1)}</td>
                <td />
                <td />
                <td className="num">{round(computed.extra.time, 1)}</td>
                <td className="num">{formatMinutes(computed.extra.time)}</td>
                <td />
                <td className="num">{round(computed.extra.fuel, 1)}</td>
                <td />
                <td />
              </tr>
              <tr className="grand-total">
                <td colSpan={15} className="total-label" {...help('grandTotal')}>
                  Total
                </td>
                <td className="num">{round(computed.grandTotal.distance, 1)}</td>
                <td />
                <td />
                <td className="num">{round(computed.grandTotal.time, 1)}</td>
                <td className="num">{formatMinutes(computed.grandTotal.time)}</td>
                <td />
                <td className="num">{round(computed.grandTotal.fuel, 1)}</td>
                <td />
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}

interface RowProps {
  wp: Waypoint;
  index: number;
  count: number;
  /** Effective altitude, inherited when the waypoint has none of its own. */
  altitude: number;
  leg: Leg | undefined;
  info: WaypointWeatherInfo;
  context: LegContext;
  selected: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<Waypoint>) => void;
  onWeather: (patch: Partial<WaypointWeather>) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}

function WaypointRows({
  wp,
  index,
  count,
  altitude,
  leg,
  info,
  context,
  selected,
  onSelect,
  onUpdate,
  onWeather,
  onMove,
  onRemove,
}: RowProps) {
  const ref = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  const w = wp.weather;
  // The forecast shows as the placeholder of an empty weather field, in the style of an inherited value.
  const fc = info.forecast;
  const forecastClass = (kind: keyof typeof info.source) =>
    info.source[kind] === 'forecast' ? ' forecast' : '';
  return (
    <>
      <tr ref={ref} className={`wp-row${selected ? ' selected' : ''}`} onClick={onSelect}>
        <td className="col-checkpoint">
          <div className="checkpoint">
            <span className="wp-index">{index + 1}</span>
            <div className="stack">
              <TextField
                value={wp.name}
                onCommit={(v) => onUpdate({ name: v })}
                placeholder="Name"
                aria-label="Name"
              />
              <TextField
                value={wp.note}
                onCommit={(v) => onUpdate({ note: v })}
                placeholder="Note"
                aria-label="Note"
                className="small"
              />
            </div>
          </div>
        </td>
        <td className="col-vor">
          <div className="stack">
            <TextField
              value={wp.vorIdent}
              onCommit={(v) => onUpdate({ vorIdent: v.toUpperCase() })}
              placeholder="Ident"
              aria-label="VOR ident"
              className="small"
            />
            <TextField
              value={wp.vorFreq}
              onCommit={(v) => onUpdate({ vorFreq: v })}
              placeholder="Freq"
              aria-label="VOR frequency"
              className="small"
            />
          </div>
        </td>
        <td />
        <td
          {...helpText(
            wp.altitude === null
              ? `${altitude} ft, inherited from the previous waypoint. ${HELP.alt.text}`
              : HELP.alt.text,
            HELP.alt.title,
          )}
        >
          <NumField
            value={wp.altitude}
            onCommit={(v) => onUpdate({ altitude: v ?? null })}
            placeholder={String(altitude)}
            aria-label="Altitude"
            className={`alt${wp.altitude === null ? ' inherited' : ''}`}
          />
        </td>
        <td className="wind-cell" {...help('wind')}>
          <NumField
            value={w.windDir}
            onCommit={(v) => onWeather({ windDir: v })}
            placeholder={fc && info.source.wind === 'forecast' ? fmtHeading(fc.windDir) : 'dir'}
            aria-label="Wind direction"
            className={`narrow${forecastClass('wind')}`}
          />
          <span>/</span>
          <NumField
            value={w.windSpeed}
            onCommit={(v) => onWeather({ windSpeed: v })}
            placeholder={
              fc && info.source.wind === 'forecast' ? String(Math.round(fc.windSpeed)) : 'kt'
            }
            aria-label="Wind speed"
            className={`narrow${forecastClass('wind')}`}
          />
        </td>
        <td {...help('temp')}>
          <NumField
            value={w.temp}
            onCommit={(v) => onWeather({ temp: v })}
            placeholder={fc && info.source.temp === 'forecast' ? String(Math.round(fc.temp)) : '°C'}
            aria-label="Temperature"
            className={`narrow${forecastClass('temp')}`}
          />
        </td>
        <td {...help('qnh')}>
          <NumField
            value={w.qnh}
            onCommit={(v) => onWeather({ qnh: v })}
            placeholder={fc && info.source.qnh === 'forecast' ? String(Math.round(fc.qnh)) : 'hPa'}
            aria-label="QNH"
            className={`alt${forecastClass('qnh')}`}
          />
        </td>
        <td colSpan={16} className="wp-fill" />
        <td className="col-actions">
          <button
            type="button"
            title="Move up"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(-1);
            }}
          >
            ↑
          </button>
          <button
            type="button"
            title="Move down"
            disabled={index === count - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(1);
            }}
          >
            ↓
          </button>
          <button
            type="button"
            title="Delete waypoint"
            className="danger"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
          >
            ×
          </button>
        </td>
      </tr>
      {leg && <LegRow leg={leg} index={index} wp={wp} context={context} onUpdate={onUpdate} />}
    </>
  );
}

function LegRow({
  leg,
  index,
  wp,
  context,
  onUpdate,
}: {
  leg: Leg;
  index: number;
  wp: Waypoint;
  context: LegContext;
  onUpdate: (patch: Partial<Waypoint>) => void;
}) {
  // A value is explicit when both ends of the leg have one, entered or forecast; otherwise it is interpolated.
  const infos = context.weatherInfo ?? [];
  const i = context.navlog.waypoints.indexOf(wp);
  const explicit = (kind: 'wind' | 'temp' | 'qnh') =>
    infos[i]?.source[kind] !== 'none' && infos[i + 1]?.source[kind] !== 'none';
  const explicitWind = explicit('wind');
  const explicitTemp = explicit('temp');
  const explicitQnh = explicit('qnh');
  const cls = (explicit: boolean) => `num${explicit ? '' : ' interpolated'}`;
  // Each value explained with the inputs it came from, under the full name of its column.
  const explained = legHelp(leg, context);
  const at = (key: keyof typeof explained) => helpText(explained[key], HELP[key].title);
  return (
    <tr className="leg-row">
      <td className="leg-label">leg {index + 1}</td>
      <td />
      <td className="num" {...at('tc')}>
        {fmtHeading(leg.tc)}
      </td>
      <td className={`num${leg.altitudeWarning ? ' warn' : ''}`} {...at('alt')}>
        {leg.altitudeFrom === leg.altitudeTo
          ? leg.altitudeFrom
          : `${leg.altitudeFrom} → ${leg.altitudeTo}`}
        {leg.altitudeWarning && ' ⚠'}
      </td>
      <td className={cls(explicitWind)} {...at('wind')}>
        {fmtHeading(leg.weather.windDir)} / {Math.round(leg.weather.windSpeed)}
      </td>
      <td className={cls(explicitTemp)} {...at('temp')}>
        {Math.round(leg.weather.temp)}
      </td>
      <td className={cls(explicitQnh)} {...at('qnh')}>
        {Math.round(leg.weather.qnh)}
      </td>
      <td {...at('cas')}>
        <NumField
          value={wp.casOverride}
          onCommit={(v) => onUpdate({ casOverride: v })}
          placeholder={String(Math.round(leg.casDerived))}
          aria-label="CAS override"
          className={`narrow${wp.casOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num" {...at('tas')}>
        {Math.round(leg.tas)}
      </td>
      <td className="num" {...at('wca')}>
        {fmtSigned(leg.wca)}
      </td>
      <td className="num" {...at('th')}>
        {fmtHeading(leg.th)}
      </td>
      <td {...at('var')}>
        <NumField
          value={wp.variationOverride}
          digits={1}
          onCommit={(v) => onUpdate({ variationOverride: v })}
          placeholder={fmtSigned(leg.variation)}
          aria-label="Variation override"
          className={`narrow${wp.variationOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num" {...at('mh')}>
        {fmtHeading(leg.mh)}
      </td>
      <td className="num" {...at('dev')}>
        {fmtSigned(leg.deviation)}
      </td>
      <td className="num strong" {...at('ch')}>
        {fmtHeading(leg.ch)}
      </td>
      <td className="num" {...at('dist')}>
        {round(leg.distance, 1)}
      </td>
      <td className="num muted" {...at('rem')}>
        {round(leg.remainingDistance, 1)}
      </td>
      <td className="num" {...at('gs')}>
        {Math.round(leg.gs)}
      </td>
      <td className="num" {...at('ete')}>
        {round(leg.ete, 1)}
      </td>
      <td className="num muted" {...at('eta')}>
        {formatMinutes(leg.eteCumulative)}
      </td>
      <td {...at('ff')}>
        <NumField
          value={wp.fuelFlowOverride}
          digits={1}
          onCommit={(v) => onUpdate({ fuelFlowOverride: v })}
          placeholder={String(round(leg.fuelFlow, 1))}
          aria-label="Fuel flow override"
          className={`narrow${wp.fuelFlowOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num" {...at('fuel')}>
        {round(leg.fuel, 1)}
      </td>
      <td className="num muted" {...at('fuelRem')}>
        {round(leg.remainingFuel, 1)}
      </td>
      <td />
    </tr>
  );
}
