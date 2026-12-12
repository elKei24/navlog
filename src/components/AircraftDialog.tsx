import { useEffect, useRef, useState } from 'react';
import { newAircraft } from '../model/factory';
import { actions, useDatabase } from '../model/store';
import type { Aircraft } from '../model/types';
import { CARD_HEADINGS } from '../nav/compass';
import { NumField, TextField } from '../ui/fields';

export function AircraftDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { aircraft } = useDatabase();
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
    if (!confirm(`Delete aircraft ${selected.registration}? Navlogs that use it keep their data but lose the aircraft link.`)) return;
    actions.deleteAircraft(selected.id);
    setSelectedId(null);
  };

  return (
    <dialog ref={ref} className="dialog aircraft-dialog" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="dialog-body">
        <header className="dialog-header">
          <h2>Aircraft</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="aircraft-layout">
          <aside className="aircraft-list">
            <ul>
              {aircraft.map((a) => (
                <li key={a.id}>
                  <button type="button" className={a.id === selected?.id ? 'selected' : ''} onClick={() => setSelectedId(a.id)}>
                    <b>{a.registration || '—'}</b>
                    <span>{a.type}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={add}>+ New aircraft</button>
          </aside>
          {selected ? <AircraftForm key={selected.id} aircraft={selected} onDelete={remove} /> : <p className="hint">Add an aircraft to get speeds, fuel flow and compass deviation into the navlog.</p>}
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
        <label>Registration<TextField value={aircraft.registration} onCommit={(v) => update({ registration: v })} /></label>
        <label>Type<TextField value={aircraft.type} onCommit={(v) => update({ type: v })} placeholder="C172" /></label>
        <label>Call sign<TextField value={aircraft.callsign} onCommit={(v) => update({ callsign: v })} /></label>
        <label>Fuel unit
          <select value={aircraft.fuelUnit} onChange={(e) => update({ fuelUnit: e.target.value as Aircraft['fuelUnit'] })}>
            <option value="gal">US gallons</option>
            <option value="L">litres</option>
          </select>
        </label>
        <label>Cruise CAS (kt)<NumField value={aircraft.cruiseCas} onCommit={(v) => update({ cruiseCas: v ?? 0 })} /></label>
        <label>Climb CAS (kt)<NumField value={aircraft.climbCas} onCommit={(v) => update({ climbCas: v ?? 0 })} /></label>
        <label>Rate of climb (ft/min)<NumField value={aircraft.climbRate} onCommit={(v) => update({ climbRate: v ?? 0 })} /></label>
        <label>Rate of descent (ft/min)<NumField value={aircraft.descentRate} onCommit={(v) => update({ descentRate: v ?? 0 })} /></label>
        <label>Fuel flow ({aircraft.fuelUnit}/h)<NumField value={aircraft.fuelFlow} onCommit={(v) => update({ fuelFlow: v ?? 0 })} /></label>
      </div>
      <fieldset className="deviation-card">
        <legend>Compass deviation card</legend>
        <p className="hint">For each magnetic heading, the compass heading to steer.</p>
        <table>
          <thead><tr><th>For</th>{CARD_HEADINGS.map((h) => <th key={h}>{h.toString().padStart(3, '0')}</th>)}</tr></thead>
          <tbody><tr><th>Steer</th>{CARD_HEADINGS.map((h, i) => <td key={h}><NumField value={aircraft.deviationCard[i]} onCommit={(v) => setCard(i, v)} /></td>)}</tr></tbody>
        </table>
      </fieldset>
      <label>Notes<textarea value={aircraft.notes} onChange={(e) => update({ notes: e.target.value })} rows={2} /></label>
      <div className="form-actions">
        <button type="button" className="danger" onClick={onDelete}>Delete aircraft</button>
      </div>
    </form>
  );
}
