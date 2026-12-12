import { useEffect, useRef } from 'react';
import {
  altitudeWarningText,
  fmtHeading,
  fmtSigned,
  formatMinutes,
  round,
  type Computed,
  type Leg,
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
import { NumField, TextField } from '../ui/fields';

interface Props {
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  aircraftList: Aircraft[];
  computed: Computed;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (navlog: Navlog) => void;
}

const COLUMNS: { key: string; label: string; title?: string }[] = [
  { key: 'checkpoint', label: 'Check point' },
  { key: 'vor', label: 'VOR' },
  { key: 'tc', label: 'TC', title: 'True course' },
  {
    key: 'alt',
    label: 'Alt',
    title: 'Altitude, ft. Leave empty to keep the altitude of the previous waypoint.',
  },
  { key: 'wind', label: 'Wind', title: 'Wind direction (true) / speed (kt)' },
  { key: 'temp', label: 'Temp', title: 'Outside air temperature, °C' },
  { key: 'qnh', label: 'QNH', title: 'QNH, hPa' },
  {
    key: 'cas',
    label: 'CAS',
    title: 'Calibrated airspeed, kt. Derived from the aircraft, type a value to override.',
  },
  { key: 'tas', label: 'TAS', title: 'True airspeed, kt' },
  { key: 'wca', label: 'WCA', title: 'Wind correction angle, −L / +R' },
  { key: 'th', label: 'TH', title: 'True heading' },
  {
    key: 'var',
    label: 'Var',
    title:
      'Magnetic variation, −E / +W. From the World Magnetic Model, type a value (east positive) to override.',
  },
  { key: 'mh', label: 'MH', title: 'Magnetic heading' },
  { key: 'dev', label: 'Dev', title: 'Compass deviation from the aircraft card' },
  { key: 'ch', label: 'CH', title: 'Compass heading' },
  { key: 'dist', label: 'Dist', title: 'Leg distance, NM' },
  { key: 'rem', label: 'Rem', title: 'Distance remaining after the leg, NM' },
  { key: 'gs', label: 'GS', title: 'Ground speed, kt' },
  { key: 'ete', label: 'ETE', title: 'Estimated time en route, minutes' },
  { key: 'eta', label: 'Σ', title: 'Time since takeoff at the end of the leg' },
  {
    key: 'ff',
    label: 'FF',
    title: 'Fuel flow on the leg, per hour. From the aircraft, type a value to override.',
  },
  { key: 'fuel', label: 'Fuel', title: 'Fuel for the leg' },
  { key: 'fuelRem', label: 'Rem', title: 'Fuel remaining after the leg' },
  { key: 'actions', label: '' },
];

export function NavlogTable({
  navlog,
  aircraft,
  aircraftList,
  computed,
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
        <label className="inline">
          Aircraft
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
        </label>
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
                <th key={c.key} className={`col-${c.key}`} title={c.title}>
                  {c.label}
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
                <td colSpan={15} className="total-label">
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
                <td colSpan={15} className="total-label">
                  <span className="inline-field">
                    Additional distance{' '}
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
                <td colSpan={15} className="total-label">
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
        <td>
          <NumField
            value={wp.altitude}
            onCommit={(v) => onUpdate({ altitude: v ?? null })}
            placeholder={String(altitude)}
            title={wp.altitude === null ? 'Inherited from the previous waypoint' : undefined}
            aria-label="Altitude"
            className={`alt${wp.altitude === null ? ' inherited' : ''}`}
          />
        </td>
        <td className="wind-cell">
          <NumField
            value={w.windDir}
            onCommit={(v) => onWeather({ windDir: v })}
            placeholder="dir"
            aria-label="Wind direction"
            className="narrow"
          />
          <span>/</span>
          <NumField
            value={w.windSpeed}
            onCommit={(v) => onWeather({ windSpeed: v })}
            placeholder="kt"
            aria-label="Wind speed"
            className="narrow"
          />
        </td>
        <td>
          <NumField
            value={w.temp}
            onCommit={(v) => onWeather({ temp: v })}
            placeholder="°C"
            aria-label="Temperature"
            className="narrow"
          />
        </td>
        <td>
          <NumField
            value={w.qnh}
            onCommit={(v) => onWeather({ qnh: v })}
            placeholder="hPa"
            aria-label="QNH"
            className="alt"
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
      {leg && <LegRow leg={leg} index={index} wp={wp} onUpdate={onUpdate} />}
    </>
  );
}

function LegRow({
  leg,
  index,
  wp,
  onUpdate,
}: {
  leg: Leg;
  index: number;
  wp: Waypoint;
  onUpdate: (patch: Partial<Waypoint>) => void;
}) {
  const explicitWind = wp.weather.windDir !== undefined && leg.to.weather.windDir !== undefined;
  const explicitTemp = wp.weather.temp !== undefined && leg.to.weather.temp !== undefined;
  const explicitQnh = wp.weather.qnh !== undefined && leg.to.weather.qnh !== undefined;
  const cls = (explicit: boolean) => `num${explicit ? '' : ' interpolated'}`;
  return (
    <tr className="leg-row">
      <td className="leg-label">leg {index + 1}</td>
      <td />
      <td className="num">{fmtHeading(leg.tc)}</td>
      <td
        className={`num${leg.altitudeWarning ? ' warn' : ''}`}
        title={altitudeWarningText(leg) || undefined}
      >
        {leg.altitudeFrom === leg.altitudeTo
          ? leg.altitudeFrom
          : `${leg.altitudeFrom} → ${leg.altitudeTo}`}
        {leg.altitudeWarning && ' ⚠'}
      </td>
      <td className={cls(explicitWind)} title={explicitWind ? undefined : 'Interpolated'}>
        {fmtHeading(leg.weather.windDir)} / {Math.round(leg.weather.windSpeed)}
      </td>
      <td className={cls(explicitTemp)} title={explicitTemp ? undefined : 'Interpolated or ISA'}>
        {Math.round(leg.weather.temp)}
      </td>
      <td className={cls(explicitQnh)} title={explicitQnh ? undefined : 'Interpolated or default'}>
        {Math.round(leg.weather.qnh)}
      </td>
      <td>
        <NumField
          value={wp.casOverride}
          onCommit={(v) => onUpdate({ casOverride: v })}
          placeholder={String(Math.round(leg.casDerived))}
          aria-label="CAS override"
          className={`narrow${wp.casOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num">{Math.round(leg.tas)}</td>
      <td className="num">{fmtSigned(leg.wca)}</td>
      <td className="num">{fmtHeading(leg.th)}</td>
      <td>
        <NumField
          value={wp.variationOverride}
          digits={1}
          onCommit={(v) => onUpdate({ variationOverride: v })}
          placeholder={fmtSigned(leg.variation)}
          title="Variation as applied (−E / +W). Type the variation east-positive to override."
          aria-label="Variation override"
          className={`narrow${wp.variationOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num">{fmtHeading(leg.mh)}</td>
      <td className="num">{fmtSigned(leg.deviation)}</td>
      <td className="num strong">{fmtHeading(leg.ch)}</td>
      <td className="num">{round(leg.distance, 1)}</td>
      <td className="num muted">{round(leg.remainingDistance, 1)}</td>
      <td className="num">{Math.round(leg.gs)}</td>
      <td className="num">{round(leg.ete, 1)}</td>
      <td className="num muted">{formatMinutes(leg.eteCumulative)}</td>
      <td>
        <NumField
          value={wp.fuelFlowOverride}
          digits={1}
          onCommit={(v) => onUpdate({ fuelFlowOverride: v })}
          placeholder={String(round(leg.fuelFlow, 1))}
          aria-label="Fuel flow override"
          className={`narrow${wp.fuelFlowOverride === undefined ? '' : ' overridden'}`}
        />
      </td>
      <td className="num">{round(leg.fuel, 1)}</td>
      <td className="num muted">{round(leg.remainingFuel, 1)}</td>
      <td />
    </tr>
  );
}
