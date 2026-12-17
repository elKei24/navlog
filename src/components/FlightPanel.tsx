import type { ReactNode } from 'react';
import { round, type Computed } from '../model/compute';
import { defaultCallsign, departureName, destinationName } from '../model/endpoints';
import { newFrequencySection } from '../model/factory';
import { defaultSectionTitle, KIND_LABEL } from '../model/frequencies';
import { PLACEHOLDER } from '../model/placeholders';
import type {
  Aircraft,
  Frequency,
  FrequencySection,
  FrequencySectionKind,
  Navlog,
} from '../model/types';
import type { HelpKey } from '../model/help';
import { NumField, TextField } from '../ui/fields';
import { Field, help, HelpIcon } from '../ui/help';

/** The tabs of the table part besides the legs, each a section of this panel. */
export type FlightTab = 'flight' | 'fuel' | 'weather' | 'frequencies';

interface Props {
  tab: FlightTab;
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  computed: Computed;
  onChange: (navlog: Navlog) => void;
}

interface SectionProps {
  navlog: Navlog;
  aircraft: Aircraft | undefined;
  computed: Computed;
  set: (patch: Partial<Navlog>) => void;
}

/** The tab of the table part that is not the legs: flight data, fuel plan, default weather or frequencies. */
export function FlightPanel({ tab, navlog, aircraft, computed, onChange }: Props) {
  const set = (patch: Partial<Navlog>) => onChange({ ...navlog, ...patch });
  const Section = SECTIONS[tab];
  return (
    <div className={`flight-panel panel-${tab}`}>
      <Section navlog={navlog} aircraft={aircraft} computed={computed} set={set} />
    </div>
  );
}

const SECTIONS: Record<FlightTab, (props: SectionProps) => ReactNode> = {
  flight: FlightSection,
  fuel: FuelSection,
  weather: WeatherSection,
  frequencies: FrequenciesSection,
};

/** Title, date, crew, aerodromes and notes: what the header of the sheet shows. */
function FlightSection({ navlog, aircraft, set }: SectionProps) {
  const dep = departureName(navlog);
  const dest = destinationName(navlog);
  return (
    <section className="card card-flight">
      <div className="grid2">
        <Field label="Title" help="title">
          <TextField value={navlog.title} onCommit={(v) => set({ title: v })} />
        </Field>
        <Field label="Date" help="date">
          <input type="date" value={navlog.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Pilot" help="pilot">
          <TextField value={navlog.pilot} onCommit={(v) => set({ pilot: v })} />
        </Field>
        <Field label="Call sign" help="callsign">
          <TextField
            value={navlog.callsign}
            onCommit={(v) => set({ callsign: v })}
            placeholder={defaultCallsign(aircraft)}
          />
        </Field>
        <Field label="Departure" help="departure">
          <TextField
            value={navlog.departure}
            onCommit={(v) => set({ departure: v })}
            placeholder={navlog.waypoints[0]?.name || 'first waypoint'}
          />
        </Field>
        <Field label="Destination" help="destination">
          <TextField
            value={navlog.destination}
            onCommit={(v) => set({ destination: v })}
            placeholder={navlog.waypoints[navlog.waypoints.length - 1]?.name || 'last waypoint'}
          />
        </Field>
        <Field label="Alternate" help="alternate">
          <TextField
            value={navlog.alternate}
            onCommit={(v) => set({ alternate: v })}
            placeholder={PLACEHOLDER.alternate}
          />
        </Field>
        <Field label={`Field elevation ${dep || 'departure'}`} help="fieldElevation">
          <TextField
            value={navlog.fieldElevationDeparture}
            onCommit={(v) => set({ fieldElevationDeparture: v })}
            placeholder={PLACEHOLDER.fieldElevationDeparture}
          />
        </Field>
        <Field label={`Field elevation ${dest || 'destination'}`} help="fieldElevation">
          <TextField
            value={navlog.fieldElevationDestination}
            onCommit={(v) => set({ fieldElevationDestination: v })}
            placeholder={PLACEHOLDER.fieldElevationDestination}
          />
        </Field>
      </div>
      <Field label="Notes" help="notes">
        <textarea
          value={navlog.notes}
          onChange={(e) => set({ notes: e.target.value })}
          rows={4}
          placeholder="Printed in the notes box of the log"
        />
      </Field>
    </section>
  );
}

/** The fuel plan: the typed quantities and what follows from the legs. */
function FuelSection({ navlog, aircraft, computed, set }: SectionProps) {
  const f = computed.fuel;
  const unit = f.unit;
  return (
    <section className="card card-fuel">
      <p className="hint">
        {aircraft
          ? `Fuel flow ${f.flow} ${unit}/h from the aircraft, unless a leg overrides it.`
          : 'No aircraft selected: pick one in the legs tab for the fuel flow.'}
      </p>
      <table className="fuel-table">
        <tbody>
          <FuelRow label="Taxi" help="taxi" unit={unit}>
            <NumField
              value={navlog.taxiFuel || undefined}
              onCommit={(v) => set({ taxiFuel: v ?? 0 })}
              placeholder="0"
            />
          </FuelRow>
          <FuelRow
            label="Trip"
            help="trip"
            unit={unit}
            value={f.trip}
            note={`${round(computed.totalTime)} min`}
          />
          <FuelRow
            label="Contingency"
            help="contingency"
            unit={unit}
            value={f.contingency}
            note="max(5 min, 5 % of trip)"
          />
          <FuelRow label="Alternate" help="alternateFuel" unit={unit} note={navlog.alternate}>
            <NumField
              value={navlog.alternateFuel || undefined}
              onCommit={(v) => set({ alternateFuel: v ?? 0 })}
              placeholder="0"
            />
          </FuelRow>
          <FuelRow
            label="Final reserve"
            help="reserve"
            unit={unit}
            value={f.reserve}
            note={
              <span className="inline-field">
                <NumField
                  value={navlog.reserveMinutes}
                  onCommit={(v) => set({ reserveMinutes: v ?? 0 })}
                  className="minutes"
                  aria-label="Final reserve minutes"
                />{' '}
                min
              </span>
            }
          />
          <FuelRow
            label="Additional"
            help="additional"
            unit={unit}
            value={f.extra}
            note={`${navlog.extraDistance} NM, ${round(computed.extra.time)} min`}
          />
          <FuelRow
            label="Required"
            help="required"
            unit={unit}
            value={f.required}
            className="total"
          />
          <FuelRow
            label="On board"
            help="onBoard"
            unit={unit}
            note={
              f.flow > 0 && navlog.fuelOnBoard > 0
                ? `${round(navlog.fuelOnBoard / f.flow, 1)} h endurance`
                : ''
            }
          >
            <NumField
              value={navlog.fuelOnBoard || undefined}
              onCommit={(v) => set({ fuelOnBoard: v ?? 0 })}
              placeholder="0"
            />
          </FuelRow>
          <FuelRow
            label="Margin"
            help="margin"
            unit={unit}
            value={f.margin}
            note={f.flow > 0 ? `${round((f.margin / f.flow) * 60)} min` : ''}
            className={f.margin < 0 ? 'total bad' : 'total'}
          />
        </tbody>
      </table>
    </section>
  );
}

/** The weather used where no waypoint has an entry. */
function WeatherSection({ navlog, set }: SectionProps) {
  const dw = navlog.defaultWeather;
  return (
    <section className="card card-weather">
      <p className="hint">
        The default weather, used where nothing is entered at a waypoint. Enter the weather you have
        in the legs tab, at the waypoints where you have it.
      </p>
      <div className="grid2">
        <Field label="Wind direction (°T)" help="dwWindDir">
          <NumField
            value={dw.windDir}
            onCommit={(v) => set({ defaultWeather: { ...dw, windDir: v ?? 0 } })}
          />
        </Field>
        <Field label="Wind speed (kt)" help="dwWindSpeed">
          <NumField
            value={dw.windSpeed}
            onCommit={(v) => set({ defaultWeather: { ...dw, windSpeed: v ?? 0 } })}
          />
        </Field>
        <Field label="QNH (hPa)" help="dwQnh">
          <NumField
            value={dw.qnh}
            onCommit={(v) => set({ defaultWeather: { ...dw, qnh: v ?? 1013 } })}
          />
        </Field>
        <Field label="Temperature at sea level (°C)" help="dwTemp">
          <NumField
            value={dw.temp}
            onCommit={(v) => set({ defaultWeather: { ...dw, temp: v ?? null } })}
            placeholder="ISA"
          />
        </Field>
      </div>
      <p className="hint">
        Wind is interpolated between the waypoints where it is entered, temperature with the ISA
        lapse rate for the leg altitude. Beyond the first and last entry the nearest value is used.
        The default temperature is lapsed from sea level to the leg altitude in the same way; leave
        it empty for ISA.
      </p>
    </section>
  );
}

/** The frequency sections, one column of the frequency box of the sheet each. */
function FrequenciesSection({ navlog, set }: SectionProps) {
  const addSection = (kind: FrequencySectionKind) => {
    const sections = [...navlog.frequencySections, newFrequencySection(kind)];
    // Keep the standard sections in their usual order, custom ones go to the end.
    const order: FrequencySectionKind[] = ['departure', 'destination', 'alternate', 'custom'];
    set({
      frequencySections: sections.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)),
    });
  };
  return (
    <section className="card card-freq">
      <div className="freq-columns">
        {navlog.frequencySections.map((section) => (
          <FrequencySectionEditor
            key={section.id}
            section={section}
            navlog={navlog}
            onChange={(next) =>
              set({
                frequencySections: navlog.frequencySections.map((x) =>
                  x.id === section.id ? next : x,
                ),
              })
            }
            onRemove={() =>
              set({
                frequencySections: navlog.frequencySections.filter((x) => x.id !== section.id),
              })
            }
          />
        ))}
      </div>
      <div className="freq-add">
        {(['departure', 'destination', 'alternate'] as const)
          .filter((kind) => !navlog.frequencySections.some((x) => x.kind === kind))
          .map((kind) => (
            <button key={kind} type="button" onClick={() => addSection(kind)}>
              + {KIND_LABEL[kind]}
            </button>
          ))}
        <button type="button" onClick={() => addSection('custom')}>
          + Section
        </button>
      </div>
      <p className="hint">
        A section is one column of the frequency box on the sheet. Add sections for en-route
        stations such as FIS or a TMA, rename them freely, and remove the ones you do not need.
      </p>
    </section>
  );
}

/** One line of the fuel plan: label, a typed or a computed quantity, the unit and a short note. */
function FuelRow({
  label,
  help: key,
  unit,
  value,
  note,
  className,
  children,
}: {
  label: string;
  help: HelpKey;
  unit: string;
  value?: number;
  note?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <tr className={className}>
      <th {...help(key)}>
        {label}
        <HelpIcon />
      </th>
      <td className="val">{children ?? round(value ?? 0, 1)}</td>
      <td className="unit">{unit}</td>
      <td className="note">{note}</td>
    </tr>
  );
}

function FrequencySectionEditor({
  section,
  navlog,
  onChange,
  onRemove,
}: {
  section: FrequencySection;
  navlog: Navlog;
  onChange: (section: FrequencySection) => void;
  onRemove: () => void;
}) {
  const list = section.frequencies;
  const setList = (frequencies: Frequency[]) => onChange({ ...section, frequencies });
  const update = (i: number, patch: Partial<Frequency>) =>
    setList(list.map((f, j) => (i === j ? { ...f, ...patch } : f)));
  const fallback = defaultSectionTitle(section, navlog);
  return (
    <div className="freq-list">
      <div className="freq-head">
        <span className="freq-kind" {...help('freqSection')}>
          {KIND_LABEL[section.kind]}
          <HelpIcon />
        </span>
        <TextField
          value={section.title}
          onCommit={(v) => onChange({ ...section, title: v })}
          placeholder={fallback || (section.kind === 'custom' ? 'Title' : KIND_LABEL[section.kind])}
          aria-label="Section title"
        />
        <button
          type="button"
          className="danger"
          aria-label="Remove section"
          title="Remove section"
          onClick={onRemove}
        >
          ×
        </button>
      </div>
      {list.map((f, i) => (
        <div key={i} className="freq-row">
          <TextField
            value={f.label}
            onCommit={(v) => update(i, { label: v })}
            placeholder={PLACEHOLDER.frequencyLabel}
            aria-label="Station"
          />
          <TextField
            value={f.value}
            onCommit={(v) => update(i, { value: v })}
            placeholder={PLACEHOLDER.frequencyValue}
            aria-label="Frequency"
          />
          <button
            type="button"
            className="danger"
            aria-label="Remove"
            onClick={() => setList(list.filter((_, j) => j !== i))}
          >
            ×
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setList([...list, { label: '', value: '' }])}>
        + Frequency
      </button>
    </div>
  );
}
