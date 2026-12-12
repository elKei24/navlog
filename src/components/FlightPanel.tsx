import { round, type Computed } from '../model/compute';
import { departureName, destinationName } from '../model/endpoints';
import { newFrequencySection } from '../model/factory';
import { defaultSectionTitle, KIND_LABEL } from '../model/frequencies';
import type { Aircraft, Frequency, FrequencySection, FrequencySectionKind, Navlog } from '../model/types';
import { NumField, TextField } from '../ui/fields';

interface Props {
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  computed: Computed;
  onChange: (navlog: Navlog) => void;
}

/** Header data, fuel plan, default weather and frequencies of a navlog. */
export function FlightPanel({ navlog, aircraft, computed, onChange }: Props) {
  const set = (patch: Partial<Navlog>) => onChange({ ...navlog, ...patch });
  const f = computed.fuel;
  const unit = f.unit;
  const dw = navlog.defaultWeather;
  const dep = departureName(navlog);
  const dest = destinationName(navlog);
  const addSection = (kind: FrequencySectionKind) => {
    const sections = [...navlog.frequencySections, newFrequencySection(kind)];
    // Keep the standard sections in their usual order, custom ones go to the end.
    const order: FrequencySectionKind[] = ['departure', 'destination', 'alternate', 'custom'];
    set({ frequencySections: sections.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)) });
  };
  return (
    <div className="flight-panel">
      <section className="card">
        <h3>Flight</h3>
        <div className="grid2">
          <label>Title<TextField value={navlog.title} onCommit={(v) => set({ title: v })} /></label>
          <label>Date<input type="date" value={navlog.date} onChange={(e) => set({ date: e.target.value })} /></label>
          <label>Pilot<TextField value={navlog.pilot} onCommit={(v) => set({ pilot: v })} /></label>
          <label>Call sign<TextField value={navlog.callsign} onCommit={(v) => set({ callsign: v })} placeholder={aircraft?.callsign || aircraft?.registration || ''} /></label>
          <label title="Empty: the first waypoint of the route">Departure<TextField value={navlog.departure} onCommit={(v) => set({ departure: v })} placeholder={navlog.waypoints[0]?.name || 'first waypoint'} /></label>
          <label title="Empty: the last waypoint of the route">Destination<TextField value={navlog.destination} onCommit={(v) => set({ destination: v })} placeholder={navlog.waypoints[navlog.waypoints.length - 1]?.name || 'last waypoint'} /></label>
          <label>Alternate<TextField value={navlog.alternate} onCommit={(v) => set({ alternate: v })} placeholder="LECH" /></label>
          <label>Field elevation {dep || 'departure'}<TextField value={navlog.fieldElevationDeparture} onCommit={(v) => set({ fieldElevationDeparture: v })} placeholder="20 ft" /></label>
          <label>Field elevation {dest || 'destination'}<TextField value={navlog.fieldElevationDestination} onCommit={(v) => set({ fieldElevationDestination: v })} placeholder="1181 ft" /></label>
        </div>
        <label>Notes<textarea value={navlog.notes} onChange={(e) => set({ notes: e.target.value })} rows={4} placeholder="Printed in the notes box of the log" /></label>
      </section>

      <section className="card">
        <h3>Fuel <small>({unit}{aircraft ? `, ${f.flow} ${unit}/h` : ', no aircraft selected'})</small></h3>
        <table className="fuel-table">
          <tbody>
            <tr><th>Taxi</th><td><NumField value={navlog.taxiFuel || undefined} onCommit={(v) => set({ taxiFuel: v ?? 0 })} className="narrow" /></td><td className="muted" /></tr>
            <tr><th>Trip</th><td className="num">{round(f.trip, 1)}</td><td className="muted">{round(computed.totalTime)} min</td></tr>
            <tr><th>Contingency</th><td className="num">{round(f.contingency, 1)}</td><td className="muted">max(5 min, 5 % of trip)</td></tr>
            <tr><th>Alternate</th><td><NumField value={navlog.alternateFuel || undefined} onCommit={(v) => set({ alternateFuel: v ?? 0 })} className="narrow" /></td><td className="muted">{navlog.alternate}</td></tr>
            <tr><th>Final reserve</th><td className="num">{round(f.reserve, 1)}</td><td className="muted"><span className="inline-field"><NumField value={navlog.reserveMinutes} onCommit={(v) => set({ reserveMinutes: v ?? 0 })} className="narrow" /> min</span></td></tr>
            <tr><th>Additional</th><td className="num">{round(f.extra, 1)}</td><td className="muted">{navlog.extraDistance} NM, {round(computed.extra.time)} min</td></tr>
            <tr className="total"><th>Required</th><td className="num">{round(f.required, 1)}</td><td /></tr>
            <tr><th>On board</th><td><NumField value={navlog.fuelOnBoard || undefined} onCommit={(v) => set({ fuelOnBoard: v ?? 0 })} className="narrow" /></td><td className="muted">{f.flow > 0 && navlog.fuelOnBoard > 0 ? `${round(navlog.fuelOnBoard / f.flow, 1)} h endurance` : ''}</td></tr>
            <tr className={f.margin < 0 ? 'bad' : 'total'}><th>Margin</th><td className="num">{round(f.margin, 1)}</td><td className="muted">{f.flow > 0 ? `${round((f.margin / f.flow) * 60)} min` : ''}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="card">
        <h3>Default weather <small>(where nothing is entered at a waypoint)</small></h3>
        <div className="grid2">
          <label>Wind direction (°T)<NumField value={dw.windDir} onCommit={(v) => set({ defaultWeather: { ...dw, windDir: v ?? 0 } })} /></label>
          <label>Wind speed (kt)<NumField value={dw.windSpeed} onCommit={(v) => set({ defaultWeather: { ...dw, windSpeed: v ?? 0 } })} /></label>
          <label>QNH (hPa)<NumField value={dw.qnh} onCommit={(v) => set({ defaultWeather: { ...dw, qnh: v ?? 1013 } })} /></label>
          <label>Temperature (°C)<NumField value={dw.temp} onCommit={(v) => set({ defaultWeather: { ...dw, temp: v ?? null } })} placeholder="ISA" /></label>
        </div>
        <p className="hint">Wind is interpolated between the waypoints where it is entered, temperature with the ISA lapse rate for the leg altitude. Beyond the first and last entry the nearest value is used.</p>
      </section>

      <section className="card">
        <h3>Frequencies</h3>
        <div className="freq-columns">
          {navlog.frequencySections.map((section) => (
            <FrequencySectionEditor
              key={section.id}
              section={section}
              navlog={navlog}
              onChange={(next) => set({ frequencySections: navlog.frequencySections.map((x) => (x.id === section.id ? next : x)) })}
              onRemove={() => set({ frequencySections: navlog.frequencySections.filter((x) => x.id !== section.id) })}
            />
          ))}
        </div>
        <div className="freq-add">
          {(['departure', 'destination', 'alternate'] as const)
            .filter((kind) => !navlog.frequencySections.some((x) => x.kind === kind))
            .map((kind) => (
              <button key={kind} type="button" onClick={() => addSection(kind)}>+ {KIND_LABEL[kind]}</button>
            ))}
          <button type="button" onClick={() => addSection('custom')}>+ Section</button>
        </div>
        <p className="hint">A section is one column of the frequency box on the sheet. Add sections for en-route stations such as FIS or a TMA, rename them freely, and remove the ones you do not need.</p>
      </section>
    </div>
  );
}

function FrequencySectionEditor({ section, navlog, onChange, onRemove }: { section: FrequencySection; navlog: Navlog; onChange: (section: FrequencySection) => void; onRemove: () => void }) {
  const list = section.frequencies;
  const setList = (frequencies: Frequency[]) => onChange({ ...section, frequencies });
  const update = (i: number, patch: Partial<Frequency>) => setList(list.map((f, j) => (i === j ? { ...f, ...patch } : f)));
  const fallback = defaultSectionTitle(section, navlog);
  return (
    <div className="freq-list">
      <div className="freq-head">
        <span className="freq-kind">{KIND_LABEL[section.kind]}</span>
        <TextField
          value={section.title}
          onCommit={(v) => onChange({ ...section, title: v })}
          placeholder={fallback || (section.kind === 'custom' ? 'Title' : KIND_LABEL[section.kind])}
          aria-label="Section title"
          title={section.kind === 'custom' ? 'Title of the section' : `Empty: the ${KIND_LABEL[section.kind].toLowerCase()} of the flight`}
        />
        <button type="button" className="danger" aria-label="Remove section" title="Remove section" onClick={onRemove}>×</button>
      </div>
      {list.map((f, i) => (
        <div key={i} className="freq-row">
          <TextField value={f.label} onCommit={(v) => update(i, { label: v })} placeholder="TWR" aria-label="Station" />
          <TextField value={f.value} onCommit={(v) => update(i, { value: v })} placeholder="118.100" aria-label="Frequency" />
          <button type="button" className="danger" aria-label="Remove" onClick={() => setList(list.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" onClick={() => setList([...list, { label: '', value: '' }])}>+ Frequency</button>
    </div>
  );
}
