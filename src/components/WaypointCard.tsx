import type { Navlog, Waypoint } from '../model/types';
import {
  effectiveAltitudes,
  moveWaypoint,
  removeWaypoint,
  updateWaypoint,
} from '../model/waypoints';
import { NumField, TextField } from '../ui/fields';

interface Props {
  navlog: Navlog;
  waypoint: Waypoint;
  onChange: (navlog: Navlog) => void;
  onSelect: (id: string | null) => void;
}

/** Floating editor for the waypoint selected on the map. */
export function WaypointCard({ navlog, waypoint, onChange, onSelect }: Props) {
  const index = navlog.waypoints.findIndex((w) => w.id === waypoint.id);
  const altitude = effectiveAltitudes(navlog.waypoints)[index]!;
  const update = (patch: Partial<Waypoint>) => onChange(updateWaypoint(navlog, waypoint.id, patch));
  return (
    <div className="wp-card">
      <header>
        <span className="wp-index">{index + 1}</span>
        <TextField
          value={waypoint.name}
          onCommit={(v) => update({ name: v })}
          placeholder="Name"
          aria-label="Name"
          autoFocus={!waypoint.name}
        />
        <button type="button" className="close" aria-label="Close" onClick={() => onSelect(null)}>
          ×
        </button>
      </header>
      <TextField
        value={waypoint.note}
        onCommit={(v) => update({ note: v })}
        placeholder="Note (what to look for)"
        aria-label="Note"
      />
      <div className="wp-card-row">
        <label title="Leave empty to keep the altitude of the previous waypoint">
          Altitude (ft)
          <NumField
            value={waypoint.altitude}
            onCommit={(v) => update({ altitude: v ?? null })}
            placeholder={String(altitude)}
            className={waypoint.altitude === null ? 'inherited' : ''}
          />
        </label>
        <label>
          Lat
          <NumField
            value={waypoint.lat}
            digits={5}
            onCommit={(v) => v !== undefined && update({ lat: v })}
          />
        </label>
        <label>
          Lon
          <NumField
            value={waypoint.lon}
            digits={5}
            onCommit={(v) => v !== undefined && update({ lon: v })}
          />
        </label>
      </div>
      <div className="wp-card-actions">
        <button
          type="button"
          title="Move up in the route"
          disabled={index === 0}
          onClick={() => onChange(moveWaypoint(navlog, waypoint.id, -1))}
        >
          ↑
        </button>
        <button
          type="button"
          title="Move down in the route"
          disabled={index === navlog.waypoints.length - 1}
          onClick={() => onChange(moveWaypoint(navlog, waypoint.id, 1))}
        >
          ↓
        </button>
        <span className="spacer" />
        <button
          type="button"
          className="danger"
          onClick={() => {
            onChange(removeWaypoint(navlog, waypoint.id));
            onSelect(null);
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
