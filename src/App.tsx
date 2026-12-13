import { useEffect, useMemo, useReducer, useState } from 'react';
import { AircraftDialog } from './components/AircraftDialog';
import { DataDialog } from './components/DataDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { FlightPanel } from './components/FlightPanel';
import { MapView } from './components/MapView';
import { NavlogTable } from './components/NavlogTable';
import { WaypointCard } from './components/WaypointCard';
import { compute } from './model/compute';
import { newId, newNavlog } from './model/factory';
import { actions, useDatabase } from './model/store';
import { PrintView } from './print/PrintView';
import {
  CompassIcon,
  FuelIcon,
  GitHubIcon,
  ListIcon,
  MapIcon,
  MenuIcon,
  PrinterIcon,
  SplitIcon,
} from './ui/icons';
import { navigate, useRoute } from './ui/route';
import { NARROW, useMediaQuery } from './ui/useMediaQuery';

const CURRENT_KEY = 'navlog.current';
const APP_TITLE = document.title;
const LAYOUT_KEY = 'navlog.layout';

/** Phone views. The print view is a fourth one, but comes from the route (see below). */
type View = 'map' | 'navlog' | 'flight';
const VIEWS: { id: View; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'navlog', label: 'Navlog', icon: ListIcon },
  { id: 'flight', label: 'Flight', icon: FuelIcon },
];
/** Desktop layout: map above the table, or one of them on its own. The print view is the fourth. */
type Layout = 'split' | 'map' | 'table';
const LAYOUTS: { id: Layout; label: string; title: string; icon: typeof SplitIcon }[] = [
  { id: 'split', label: 'Split', title: 'Map above the table', icon: SplitIcon },
  { id: 'map', label: 'Map', title: 'Map only', icon: MapIcon },
  { id: 'table', label: 'Table', title: 'Table only', icon: ListIcon },
];
const PRINT = { label: 'Print', title: 'The sheet as it will be printed', icon: PrinterIcon };
const loadLayout = (): Layout => {
  const v = localStorage.getItem(LAYOUT_KEY);
  return v === 'map' || v === 'table' ? v : 'split';
};

export function App() {
  const db = useDatabase();
  const narrow = useMediaQuery(NARROW);
  // The URL says which navlog is open and whether the print view is shown, so that both can be
  // bookmarked and Back leads out of the print view. A URL without a navlog opens the one that
  // was open last.
  const route = useRoute();
  const [lastId] = useState(() => localStorage.getItem(CURRENT_KEY));
  const [aircraftOpen, setAircraftOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>('map');
  const [layout, setLayout] = useState<Layout>(loadLayout);
  const [dataOpen, setDataOpen] = useState(false);
  // Closed, or open with the message the map opened it with (an OpenAIP key it needs or that was refused).
  const [settings, setSettings] = useState<{ error?: string } | null>(null);
  // Counts the saves of the OpenAIP key, so that the map rebuilds its overlay.
  const [aeroKeyVersion, aeroKeyChanged] = useReducer((n: number) => n + 1, 0);
  const [menuOpen, setMenuOpen] = useState(false);
  // A navlog the URL names but this browser does not have stays missing, instead of another one
  // turning up in its place: the link may come from a different browser, or the navlog is deleted.
  const navlog =
    route.navlogId !== null
      ? db.navlogs.find((n) => n.id === route.navlogId)
      : (db.navlogs.find((n) => n.id === lastId) ?? db.navlogs[0]);
  const missing = route.navlogId !== null && !navlog;
  const printing = route.print;
  const selected = navlog?.waypoints.find((w) => w.id === selectedId);
  const aircraft = db.aircraft.find((a) => a.id === navlog?.aircraftId);
  const computed = useMemo(() => (navlog ? compute(navlog, aircraft) : null), [navlog, aircraft]);

  const navlogId = navlog?.id ?? null;
  useEffect(() => {
    if (navlogId === null) return;
    localStorage.setItem(CURRENT_KEY, navlogId);
    // Keep the address bar bookmarkable when the app was opened without a navlog in the URL.
    if (route.navlogId === null) navigate({ navlogId, print: false }, { replace: true });
  }, [navlogId, route.navlogId]);
  // The title is what a bookmark is called, and what the browser suggests as the PDF's file name.
  const title = navlog ? `${navlog.title || 'untitled'} · Navlog` : APP_TITLE;
  useEffect(() => {
    document.title = title;
  }, [title]);

  const openNavlog = (id: string | null) =>
    navigate({ navlogId: id, print: id !== null && printing });
  const setPrinting = (print: boolean) => navigate({ navlogId, print });
  useEffect(() => {
    localStorage.setItem(LAYOUT_KEY, layout);
  }, [layout]);

  const create = () => {
    const n = newNavlog({ title: 'New flight', aircraftId: db.aircraft[0]?.id ?? null });
    actions.saveNavlog(n);
    openNavlog(n.id);
  };
  const duplicate = () => {
    if (!navlog) return;
    // A new id, or saving the copy would overwrite the original.
    const n = newNavlog({
      ...navlog,
      id: newId(),
      createdAt: new Date().toISOString(),
      title: `${navlog.title} (copy)`,
    });
    actions.saveNavlog(n);
    openNavlog(n.id);
  };
  const remove = () => {
    if (!navlog || !confirm(`Delete navlog "${navlog.title}"?`)) return;
    actions.deleteNavlog(navlog.id);
    // Replaces the entry of the deleted navlog, so that Back does not lead to it.
    navigate({ navlogId: null, print: false }, { replace: true });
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
          onChange={(e) => openNavlog(e.target.value || null)}
          aria-label="Navlog"
        >
          {!navlog && (
            <option value="">
              {db.navlogs.length === 0 ? 'No navlogs yet' : 'Choose a navlog'}
            </option>
          )}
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
                aria-checked={!printing && layout === id}
                className={!printing && layout === id ? 'active' : ''}
                title={title}
                onClick={() => {
                  setLayout(id);
                  setPrinting(false);
                }}
              >
                <Icon width={16} height={16} />
                <span>{label}</span>
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={printing}
              className={printing ? 'active' : ''}
              title={PRINT.title}
              disabled={!navlog}
              onClick={() => setPrinting(true)}
            >
              <PRINT.icon width={16} height={16} />
              <span>{PRINT.label}</span>
            </button>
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
          <button type="button" onClick={act(() => setSettings({}))}>
            Settings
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
      <main className={`main${narrow ? ' narrow' : ` layout-${printing ? 'print' : layout}`}`}>
        {navlog ? (
          <>
            {printing ? (
              <PrintView navlog={navlog} aircraft={aircraft} computed={computed!} />
            ) : (
              <>
                {showMap && (
                  <section className="map-section">
                    <MapView
                      navlog={navlog}
                      selectedId={selectedId}
                      onSelect={setSelectedId}
                      onChange={actions.saveNavlog}
                      onOpenSettings={(error) => setSettings({ error })}
                      aeroKeyVersion={aeroKeyVersion}
                    />
                    {selected && (
                      <WaypointCard
                        // A new card for each waypoint: a field never carries text over to the next one.
                        key={selected.id}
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
                        key={navlog.id}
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
                        // As for the table: fields being edited belong to the navlog they were opened with.
                        key={navlog.id}
                        navlog={navlog}
                        aircraft={aircraft}
                        computed={computed!}
                        onChange={actions.saveNavlog}
                      />
                    )}
                  </section>
                )}
              </>
            )}
            {narrow && (
              <nav className="bottom-nav">
                {VIEWS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={!printing && view === id ? 'active' : ''}
                    onClick={() => {
                      setView(id);
                      setPrinting(false);
                    }}
                  >
                    <Icon />
                    <span>{label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={printing ? 'active' : ''}
                  onClick={() => setPrinting(true)}
                >
                  <PRINT.icon />
                  <span>{PRINT.label}</span>
                </button>
              </nav>
            )}
          </>
        ) : (
          <p className="hint empty">
            {missing
              ? 'This link leads to a navlog that is not stored in this browser. Navlogs are kept on the device they were made on; export and import carries them over.'
              : 'Create a navlog to start planning.'}
          </p>
        )}
      </main>
      <AircraftDialog open={aircraftOpen} onClose={() => setAircraftOpen(false)} />
      <DataDialog open={dataOpen} onClose={() => setDataOpen(false)} current={navlog} />
      <SettingsDialog
        open={settings !== null}
        error={settings?.error}
        onClose={() => setSettings(null)}
        onAeroKeyChange={aeroKeyChanged}
      />
    </>
  );
}
