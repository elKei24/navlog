import { useEffect, useRef, useState } from 'react';
import { today } from '../model/factory';
import { actions, useDatabase } from '../model/store';
import {
  canPickSaveLocation,
  navlogBundle,
  parse,
  safeFilename,
  saveFile,
  serialize,
} from '../model/transfer';
import type { Database, Navlog } from '../model/types';

interface Props {
  open: boolean;
  onClose: () => void;
  current: Navlog | undefined;
}

type Pending = { name: string; data: Pick<Database, 'aircraft' | 'navlogs'> };

/** Export and import of navlogs and aircraft as JSON files. */
export function DataDialog({ open, onClose, current }: Props) {
  const db = useDatabase();
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [aircraftId, setAircraftId] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // Start afresh each time the dialog is closed.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setSaved(null);
      setPending(null);
      setError(null);
      setDone(null);
    }
  }

  const save = async (filename: string, text: string) => {
    setSaved(null);
    const result = await saveFile(filename, text);
    if (result.outcome === 'saved') setSaved(`Saved ${result.name}.`);
    if (result.outcome === 'downloaded') setSaved(`Downloaded ${result.name}.`);
  };
  const exportNavlog = () => {
    if (current)
      void save(
        `navlog-${safeFilename(`${current.date}-${current.title}`)}.json`,
        serialize(navlogBundle(current, db.aircraft)),
      );
  };
  const exportAircraft = () => {
    const a = db.aircraft.find((x) => x.id === aircraftId) ?? db.aircraft[0];
    if (a) void save(`aircraft-${safeFilename(a.registration)}.json`, serialize({ aircraft: [a] }));
  };
  const exportAll = () => void save(`navlog-all-${today()}.json`, serialize(db));

  const onFile = async (file: File | undefined) => {
    setError(null);
    setDone(null);
    setPending(null);
    if (!file) return;
    try {
      setPending({ name: file.name, data: parse(await file.text()) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    if (fileRef.current) fileRef.current.value = '';
  };
  const doImport = () => {
    if (!pending) return;
    actions.merge(pending.data);
    setDone(
      `Imported ${pending.data.aircraft.length} aircraft and ${pending.data.navlogs.length} navlog(s) from ${pending.name}.`,
    );
    setPending(null);
  };
  const known = (list: { id: string }[], ids: { id: string }[]) =>
    list.filter((x) => ids.some((y) => y.id === x.id)).length;

  return (
    <dialog
      ref={ref}
      className="dialog data-dialog"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="dialog-body">
        <header className="dialog-header">
          <h2>Export &amp; import</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <p className="hint">
          All data lives in this browser only. Export it to keep a backup or to move it to another
          device.
        </p>
        <div className="data-columns">
          <section>
            <h3>Export</h3>
            <div className="data-row">
              <button type="button" onClick={exportNavlog} disabled={!current}>
                This navlog
              </button>
              <span className="hint">
                {current ? `${current.title || 'untitled'}, with its aircraft` : 'no navlog open'}
              </span>
            </div>
            <div className="data-row">
              <button type="button" onClick={exportAircraft} disabled={db.aircraft.length === 0}>
                Aircraft
              </button>
              <select
                value={aircraftId || db.aircraft[0]?.id || ''}
                onChange={(e) => setAircraftId(e.target.value)}
                aria-label="Aircraft to export"
              >
                {db.aircraft.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.registration}
                  </option>
                ))}
              </select>
            </div>
            <div className="data-row">
              <button type="button" onClick={exportAll}>
                Everything
              </button>
              <span className="hint">
                {db.navlogs.length} navlog(s), {db.aircraft.length} aircraft
              </span>
            </div>
            <p className={saved ? 'ok' : 'hint'}>
              {saved ??
                (canPickSaveLocation()
                  ? 'The browser asks where to save the file.'
                  : 'The file goes to the downloads folder of the browser.')}
            </p>
          </section>
          <section>
            <h3>Import</h3>
            <div
              className={`import-drop${dragging ? ' dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void onFile(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              <button type="button" onClick={() => fileRef.current?.click()}>
                Choose a file…
              </button>
              <span className="hint">or drop an exported file here</span>
            </div>
            {error && <p className="error">{error}</p>}
            {pending && (
              <div className="import-preview">
                <p>
                  <b>{pending.name}</b>: {pending.data.aircraft.length} aircraft (
                  {known(pending.data.aircraft, db.aircraft)} already here),{' '}
                  {pending.data.navlogs.length} navlog(s) ({known(pending.data.navlogs, db.navlogs)}{' '}
                  already here).
                </p>
                <ul className="hint">
                  {pending.data.aircraft.map((a) => (
                    <li key={a.id}>Aircraft {a.registration}</li>
                  ))}
                  {pending.data.navlogs.map((n) => (
                    <li key={n.id}>
                      Navlog {n.date} · {n.title || 'untitled'} ({n.waypoints.length} waypoints)
                    </li>
                  ))}
                </ul>
                <p className="hint">
                  Entries that are already here are replaced by the imported version, everything
                  else is kept.
                </p>
                <button type="button" className="primary" onClick={doImport}>
                  Import
                </button>
              </div>
            )}
            {done && <p className="ok">{done}</p>}
          </section>
        </div>
      </div>
    </dialog>
  );
}
