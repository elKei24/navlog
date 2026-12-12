import { useEffect, useMemo, useState } from 'react';
import { AircraftDialog } from './components/AircraftDialog';
import { DataDialog } from './components/DataDialog';
import { FlightPanel } from './components/FlightPanel';
import { MapView } from './components/MapView';
import { NavlogTable } from './components/NavlogTable';
import { PrintSheet } from './components/PrintSheet';
import { WaypointCard } from './components/WaypointCard';
import { compute } from './model/compute';
import { newNavlog } from './model/factory';
import { actions, useDatabase } from './model/store';

const CURRENT_KEY = 'navlog.current';

export function App() {
  const db = useDatabase();
  const [currentId, setCurrentId] = useState<string | null>(() => localStorage.getItem(CURRENT_KEY));
  const [aircraftOpen, setAircraftOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<'navlog' | 'flight'>('navlog');
  const [printing, setPrinting] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const navlog = db.navlogs.find((n) => n.id === currentId) ?? db.navlogs[0];
  const selected = navlog?.waypoints.find((w) => w.id === selectedId);
  const aircraft = db.aircraft.find((a) => a.id === navlog?.aircraftId);
  const computed = useMemo(() => (navlog ? compute(navlog, aircraft) : null), [navlog, aircraft]);

  useEffect(() => {
    if (navlog) localStorage.setItem(CURRENT_KEY, navlog.id);
  }, [navlog]);

  const create = () => {
    const n = newNavlog({ title: 'New flight', aircraftId: db.aircraft[0]?.id ?? null });
    actions.saveNavlog(n);
    setCurrentId(n.id);
  };
  const duplicate = () => {
    if (!navlog) return;
    const n = newNavlog({ ...navlog, title: `${navlog.title} (copy)` });
    actions.saveNavlog(n);
    setCurrentId(n.id);
  };
  const remove = () => {
    if (!navlog || !confirm(`Delete navlog "${navlog.title}"?`)) return;
    actions.deleteNavlog(navlog.id);
    setCurrentId(null);
  };

  return (
    <>
      <header className="topbar">
        <h1>🧭 Navlog</h1>
        <select value={navlog?.id ?? ''} onChange={(e) => setCurrentId(e.target.value)} aria-label="Navlog">
          {db.navlogs.length === 0 && <option value="">No navlogs yet</option>}
          {db.navlogs.map((n) => (
            <option key={n.id} value={n.id}>{n.date} · {n.title || 'untitled'}</option>
          ))}
        </select>
        <button type="button" onClick={create}>New</button>
        <button type="button" onClick={duplicate} disabled={!navlog}>Duplicate</button>
        <button type="button" onClick={remove} disabled={!navlog}>Delete</button>
        <span className="spacer" />
        <button type="button" onClick={() => setAircraftOpen(true)}>Aircraft</button>
        <button type="button" onClick={() => setDataOpen(true)}>Export / import</button>
        <button type="button" onClick={() => setPrinting(true)} disabled={!navlog}>Print</button>
      </header>
      {printing && navlog ? (
        <div className="print-view">
          <div className="print-toolbar">
            <button type="button" onClick={() => setPrinting(false)}>← Back</button>
            <span className="hint">Print and choose “Save as PDF” to get the PDF. Set the paper to A4 landscape if the browser does not pick it up.</span>
            <span className="spacer" />
            <button type="button" className="primary" onClick={() => window.print()}>Print / save as PDF</button>
          </div>
          <PrintSheet navlog={navlog} aircraft={aircraft} computed={computed!} />
        </div>
      ) : (
      <main className="main">
        {navlog ? (
          <>
            <section className="map-section">
              <MapView navlog={navlog} selectedId={selectedId} onSelect={setSelectedId} onChange={actions.saveNavlog} />
              {selected && <WaypointCard navlog={navlog} waypoint={selected} onChange={actions.saveNavlog} onSelect={setSelectedId} />}
            </section>
            <section className="table-section">
              <nav className="tabs">
                <button type="button" className={tab === 'navlog' ? 'active' : ''} onClick={() => setTab('navlog')}>Navlog</button>
                <button type="button" className={tab === 'flight' ? 'active' : ''} onClick={() => setTab('flight')}>Flight &amp; fuel</button>
              </nav>
              {tab === 'navlog' ? (
                <NavlogTable
                  navlog={navlog}
                  aircraft={aircraft}
                  aircraftList={db.aircraft}
                  computed={computed!}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onChange={actions.saveNavlog}
                />
              ) : (
                <FlightPanel navlog={navlog} aircraft={aircraft} computed={computed!} onChange={actions.saveNavlog} />
              )}
            </section>
          </>
        ) : (
          <p className="hint empty">Create a navlog to start planning.</p>
        )}
      </main>
      )}
      <AircraftDialog open={aircraftOpen} onClose={() => setAircraftOpen(false)} />
      <DataDialog open={dataOpen} onClose={() => setDataOpen(false)} current={navlog} />
    </>
  );
}
