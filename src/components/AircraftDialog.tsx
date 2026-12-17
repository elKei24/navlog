import { useEffect, useRef, useState } from 'react';
import { newAircraft } from '../model/factory';
import { PLACEHOLDER } from '../model/placeholders';
import { actions, useDatabase } from '../model/store';
import type { Aircraft } from '../model/types';
import { CARD_HEADINGS } from '../nav/compass';
import { NumField, TextField } from '../ui/fields';
import { Field, help, HelpIcon } from '../ui/help';
import { NARROW, useMediaQuery } from '../ui/useMediaQuery';

export function AircraftDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { aircraft } = useDatabase();
  const narrow = useMediaQuery(NARROW);
  const ref = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(aircraft[0]?.id ?? null);
  const selected = aircraft.find((a) => a.id === selectedId) ?? aircraft[0];

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const add = () => {
    const a = newAircraft({ registration: 'NEW' });
    actions.saveAircraft(a);
    setSelectedId(a.id);
  };
  const remove = () => {
    if (!selected) return;
    if (
      !confirm(
        `Delete aircraft ${selected.registration}? Navlogs that use it keep their data but lose the aircraft link.`,
      )
    )
      return;
    actions.deleteAircraft(selected.id);
    setSelectedId(null);
  };

  return (
    <dialog
      ref={ref}
      className="dialog aircraft-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="dialog-body">
        <header className="dialog-header">
          <h2>Aircraft</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <div className={`aircraft-layout${narrow ? ' narrow' : ''}`}>
          {narrow ? (
            // On a phone the list becomes a drop-down, so the form gets the whole width.
            <div className="aircraft-picker">
              <select
                value={selected?.id ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
                aria-label="Aircraft"
              >
                {aircraft.length === 0 && <option value="">No aircraft yet</option>}
                {aircraft.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.registration || '—'}
                    {a.type ? ` (${a.type})` : ''}
                  </option>
                ))}
              </select>
              <button type="button" onClick={add}>
                + New
              </button>
            </div>
          ) : (
            <aside className="aircraft-list">
              <ul>
                {aircraft.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      className={a.id === selected?.id ? 'selected' : ''}
                      onClick={() => setSelectedId(a.id)}
                    >
                      <b>{a.registration || '—'}</b>
                      <span>{a.type}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={add}>
                + New aircraft
              </button>
            </aside>
          )}
          {selected ? (
            <AircraftForm key={selected.id} aircraft={selected} onDelete={remove} />
          ) : (
            <p className="hint">
              Add an aircraft to get speeds, fuel flow and compass deviation into the navlog.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

function AircraftForm({ aircraft, onDelete }: { aircraft: Aircraft; onDelete: () => void }) {
  const update = (patch: Partial<Aircraft>) => actions.saveAircraft({ ...aircraft, ...patch });
  const setCard = (i: number, v: number | undefined) => {
    const card = [...aircraft.deviationCard];
    card[i] = v ?? CARD_HEADINGS[i]!;
    update({ deviationCard: card });
  };
  return (
    <form className="aircraft-form" onSubmit={(e) => e.preventDefault()}>
      <div className="grid2">
        <Field label="Registration" help="acRegistration">
          <TextField value={aircraft.registration} onCommit={(v) => update({ registration: v })} />
        </Field>
        <Field label="Type" help="acType">
          <TextField
            value={aircraft.type}
            onCommit={(v) => update({ type: v })}
            placeholder={PLACEHOLDER.aircraftType}
          />
        </Field>
        <Field label="Call sign" help="acCallsign">
          <TextField
            value={aircraft.callsign}
            onCommit={(v) => update({ callsign: v })}
            placeholder={aircraft.registration}
          />
        </Field>
        <Field label="Fuel unit" help="acFuelUnit">
          <select
            value={aircraft.fuelUnit}
            onChange={(e) => update({ fuelUnit: e.target.value as Aircraft['fuelUnit'] })}
          >
            <option value="gal">US gallons</option>
            <option value="L">litres</option>
          </select>
        </Field>
        <Field label="Cruise CAS (kt)" help="acCruiseCas">
          <NumField value={aircraft.cruiseCas} onCommit={(v) => update({ cruiseCas: v ?? 0 })} />
        </Field>
        <Field label="Climb CAS (kt)" help="acClimbCas">
          <NumField value={aircraft.climbCas} onCommit={(v) => update({ climbCas: v ?? 0 })} />
        </Field>
        <Field label="Rate of climb (ft/min)" help="acClimbRate">
          <NumField value={aircraft.climbRate} onCommit={(v) => update({ climbRate: v ?? 0 })} />
        </Field>
        <Field label="Rate of descent (ft/min)" help="acDescentRate">
          <NumField
            value={aircraft.descentRate}
            onCommit={(v) => update({ descentRate: v ?? 0 })}
          />
        </Field>
        <Field label={`Fuel flow (${aircraft.fuelUnit}/h)`} help="acFuelFlow">
          <NumField value={aircraft.fuelFlow} onCommit={(v) => update({ fuelFlow: v ?? 0 })} />
        </Field>
      </div>
      <fieldset className="deviation-card">
        <legend {...help('acDeviationCard')}>
          Compass deviation card
          <HelpIcon />
        </legend>
        <p className="hint">For each magnetic heading, the compass heading to steer.</p>
        <div className="deviation-grid">
          {CARD_HEADINGS.map((h, i) => (
            <label key={h}>
              <span>for {h.toString().padStart(3, '0')}</span>
              <NumField
                value={aircraft.deviationCard[i]}
                onCommit={(v) => setCard(i, v)}
                aria-label={`Steer for ${h}`}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Notes" help="acNotes">
        <textarea
          value={aircraft.notes}
          onChange={(e) => update({ notes: e.target.value })}
          rows={2}
        />
      </Field>
      <div className="form-actions">
        <button type="button" className="danger" onClick={onDelete}>
          Delete aircraft
        </button>
      </div>
    </form>
  );
}
