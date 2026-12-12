import { useEffect, useMemo, useState } from 'react';
import { AircraftDialog } from './components/AircraftDialog';
import { DataDialog } from './components/DataDialog';
import { FlightPanel } from './components/FlightPanel';
import { MapView } from './components/MapView';
import { NavlogTable } from './components/NavlogTable';
import { PrintSheet, type PrintLayout } from './components/PrintSheet';
import { WaypointCard } from './components/WaypointCard';
import { compute } from './model/compute';
import { newNavlog } from './model/factory';
import { actions, useDatabase } from './model/store';
import {
  CompassIcon,
  FuelIcon,
  GitHubIcon,
  ListIcon,
  MapIcon,
  MenuIcon,
  SplitIcon,
} from './ui/icons';
import { NARROW, useMediaQuery } from './ui/useMediaQuery';

const CURRENT_KEY = 'navlog.current';
const LAYOUT_KEY = 'navlog.layout';
const PRINT_LAYOUT_KEY = 'navlog.printLayout';

type View = 'map' | 'navlog' | 'flight';
/** Desktop layout: map above the table, or one of them on its own. */
type Layout = 'split' | 'map' | 'table';
const LAYOUTS: { id: Layout; label: string; title: string; icon: typeof SplitIcon }[] = [
  { id: 'split', label: 'Split', title: 'Map above the table', icon: SplitIcon },
  { id: 'map', label: 'Map', title: 'Map only', icon: MapIcon },
  { id: 'table', label: 'Table', title: 'Table only', icon: ListIcon },
];
const loadLayout = (): Layout => {
  const v = localStorage.getItem(LAYOUT_KEY);
  return v === 'map' || v === 'table' ? v : 'split';
};

const PRINT_LAYOUTS: { id: PrintLayout; label: string; title: string; hint: string }[] = [
  {
    id: 'classic',
    label: 'Classic',
    title: 'The paper form with every planning value',
    hint: 'The full form, for planning and filing.',
  },
  {
    id: 'kneeboard',
    label: 'Kneeboard',
    title: 'Only what is needed in flight',
    hint: 'For the flight: fold in the middle to A5.',
  },
];
const loadPrintLayout = (): PrintLayout =>
  localStorage.getItem(PRINT_LAYOUT_KEY) === 'kneeboard' ? 'kneeboard' : 'classic';

export function App() {
  const db = useDatabase();
  const narrow = useMediaQuery(NARROW);
  const [currentId, setCurrentId] = useState<string | null>(() =>
    localStorage.getItem(CURRENT_KEY),
  );
  const [aircraftOpen, setAircraftOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>('map');
  const [layout, setLayout] = useState<Layout>(loadLayout);
  const [printing, setPrinting] = useState(false);
  const [printLayout, setPrintLayout] = useState<PrintLayout>(loadPrintLayout);
  const [dataOpen, setDataOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navlog = db.navlogs.find((n) => n.id === currentId) ?? db.navlogs[0];
  const selected = navlog?.waypoints.find((w) => w.id === selectedId);
  const aircraft = db.aircraft.find((a) => a.id === navlog?.aircraftId);
  const computed = useMemo(() => (navlog ? compute(navlog, aircraft) : null), [navlog, aircraft]);

  useEffect(() => {
    if (navlog) localStorage.setItem(CURRENT_KEY, navlog.id);
  }, [navlog]);
  useEffect(() => {
    localStorage.setItem(LAYOUT_KEY, layout);
  }, [layout]);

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
  const act = (fn: () => void) => () => {
    setMenuOpen(false);
    fn();
  };

  // On a phone the map, the table and the flight panel are separate views; on a desktop the map sits above the
  // other two, unless the layout switch shows only one of them.
  const showMap = narrow ? view === 'map' : layout !== 'table';
  const bottomView: Exclude<View, 'map'> = view === 'flight' ? 'flight' : 'navlog';
  const showBottom = narrow ? view !== 'map' : layout !== 'map';

  return (
    <>
      <header className="topbar">
        <h1>
          <CompassIcon width={22} height={22} />
          <span className="title-text">Navlog</span>
        </h1>
        <select
          value={navlog?.id ?? ''}
          onChange={(e) => setCurrentId(e.target.value)}
          aria-label="Navlog"
        >
          {db.navlogs.length === 0 && <option value="">No navlogs yet</option>}
          {db.navlogs.map((n) => (
            <option key={n.id} value={n.id}>
              {n.date} · {n.title || 'untitled'}
            </option>
          ))}
        </select>
        {!narrow && (
          <div className="layout-switch" role="radiogroup" aria-label="Layout">
            {LAYOUTS.map(({ id, label, title, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={layout === id}
                className={layout === id ? 'active' : ''}
                title={title}
                onClick={() => setLayout(id)}
              >
                <Icon width={16} height={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="menu-toggle"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <MenuIcon width={20} height={20} />
        </button>
        <div className={`actions${menuOpen ? ' open' : ''}`}>
          <button type="button" onClick={act(create)}>
            New
          </button>
          <button type="button" onClick={act(duplicate)} disabled={!navlog}>
            Duplicate
          </button>
          <button type="button" onClick={act(remove)} disabled={!navlog}>
            Delete
          </button>
          <span className="spacer" />
          <button type="button" onClick={act(() => setAircraftOpen(true))}>
            Aircraft
          </button>
          <button type="button" onClick={act(() => setDataOpen(true))}>
            Export / import
          </button>
          <button type="button" onClick={act(() => setPrinting(true))} disabled={!navlog}>
            Print
          </button>
          <a
            className="repo-link"
            href="https://github.com/elKei24/navlog"
            target="_blank"
            rel="noopener noreferrer"
            title={`Navlog ${__APP_VERSION__} · Source on GitHub`}
          >
            <GitHubIcon />
            <span>GitHub</span>
            <small className="version">{__APP_VERSION__}</small>
          </a>
        </div>
      </header>
      {printing && navlog ? (
        <div className="print-view">
          <div className="print-toolbar">
            <button type="button" onClick={() => setPrinting(false)}>
              ← Back
            </button>
            <div className="layout-switch" role="radiogroup" aria-label="Print layout">
              {PRINT_LAYOUTS.map(({ id, label, title }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={printLayout === id}
                  className={printLayout === id ? 'active' : ''}
                  title={title}
                  onClick={() => {
                    setPrintLayout(id);
                    localStorage.setItem(PRINT_LAYOUT_KEY, id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="hint">
              {PRINT_LAYOUTS.find((l) => l.id === printLayout)!.hint} Print and choose “Save as PDF”
              to get the PDF. Set the paper to A4 landscape if the browser does not pick it up.
            </span>
            <span className="spacer" />
            <button type="button" className="primary" onClick={() => window.print()}>
              Print / save as PDF
            </button>
          </div>
          <PrintSheet
            layout={printLayout}
            navlog={navlog}
            aircraft={aircraft}
            computed={computed!}
          />
        </div>
      ) : (
        <main className={`main${narrow ? ' narrow' : ` layout-${layout}`}`}>
          {navlog ? (
            <>
              {showMap && (
                <section className="map-section">
                  <MapView
                    navlog={navlog}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onChange={actions.saveNavlog}
                  />
                  {selected && (
                    <WaypointCard
                      navlog={navlog}
                      waypoint={selected}
                      onChange={actions.saveNavlog}
                      onSelect={setSelectedId}
                    />
                  )}
                </section>
              )}
              {showBottom && (
                <section className="table-section">
                  {!narrow && (
                    <nav className="tabs">
                      <button
                        type="button"
                        className={bottomView === 'navlog' ? 'active' : ''}
                        onClick={() => setView('navlog')}
                      >
                        Navlog
                      </button>
                      <button
                        type="button"
                        className={bottomView === 'flight' ? 'active' : ''}
                        onClick={() => setView('flight')}
                      >
                        Flight &amp; fuel
                      </button>
                    </nav>
                  )}
                  {bottomView === 'navlog' ? (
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
                    <FlightPanel
                      navlog={navlog}
                      aircraft={aircraft}
                      computed={computed!}
                      onChange={actions.saveNavlog}
                    />
                  )}
                </section>
              )}
              {narrow && (
                <nav className="bottom-nav">
                  {(['map', 'navlog', 'flight'] as View[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={view === v ? 'active' : ''}
                      onClick={() => setView(v)}
                    >
                      {v === 'map' ? <MapIcon /> : v === 'navlog' ? <ListIcon /> : <FuelIcon />}
                      <span>{v === 'map' ? 'Map' : v === 'navlog' ? 'Navlog' : 'Flight'}</span>
                    </button>
                  ))}
                </nav>
              )}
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
