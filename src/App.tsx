import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AircraftDialog } from './components/AircraftDialog';
import { DataDialog } from './components/DataDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { useForecast } from './components/useForecast';
import { readForecastEnabled, storeForecastEnabled } from './model/openMeteo';
import { FlightPanel, type FlightTab } from './components/FlightPanel';
import { MapView } from './components/MapView';
import { NavlogTable } from './components/NavlogTable';
import { WaypointCard } from './components/WaypointCard';
import { compute } from './model/compute';
import { newId, newNavlog } from './model/factory';
import { actions, useDatabase } from './model/store';
import { PrintView } from './print/PrintView';
import { HelpLayer } from './ui/help';
import {
  CompassIcon,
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
const TAB_KEY = 'navlog.tab';

/** Phone views. The print view is a third one, but comes from the route (see below). */
type View = 'map' | 'table';
const VIEWS: { id: View; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'table', label: 'Table', icon: ListIcon },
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
/** The tabs of the table part: the legs, and one for each group of the other flight data. */
type Tab = 'legs' | FlightTab;
const TABS: { id: Tab; label: string }[] = [
  { id: 'legs', label: 'Legs' },
  { id: 'flight', label: 'Flight' },
  { id: 'fuel', label: 'Fuel' },
  { id: 'frequencies', label: 'Frequencies' },
];
const loadTab = (): Tab => {
  const v = localStorage.getItem(TAB_KEY);
  return TABS.find((t) => t.id === v)?.id ?? 'legs';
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
  const [tab, setTab] = useState<Tab>(loadTab);
  const [dataOpen, setDataOpen] = useState(false);
  // Closed, or open with the message the map opened it with (an OpenAIP key it needs or that was refused).
  const [settings, setSettings] = useState<{ error?: string } | null>(null);
  // Counts the saves of the OpenAIP key, so that the map rebuilds its overlay.
  const [aeroKeyVersion, aeroKeyChanged] = useReducer((n: number) => n + 1, 0);
  const [menuOpen, setMenuOpen] = useState(false);
  const topbarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!topbarRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);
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
  // The forecast of the open navlog, fetched by the hook and stored with the navlog.
  const [forecastEnabled, setForecastEnabled] = useState(readForecastEnabled);
  const forecast = useForecast(navlog, forecastEnabled);
  const changeForecastEnabled = (on: boolean) => {
    storeForecastEnabled(on);
    setForecastEnabled(on);
    // Off means off: nothing fetched earlier is used either.
    if (!on) actions.clearForecasts();
  };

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
  useEffect(() => {
    localStorage.setItem(TAB_KEY, tab);
  }, [tab]);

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

  // On a phone the map and the table part are separate views; on a desktop the map sits above the
  // table part, unless the layout switch shows only one of them. The table part has the same tabs
  // in both layouts.
  const showMap = narrow ? view === 'map' : layout !== 'table';
  const showTable = narrow ? view === 'table' : layout !== 'map';

  return (
    <>
      <header className="topbar" ref={topbarRef}>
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
                {showTable && (
                  <section className="table-section">
                    <nav className="tabs" role="tablist" aria-label="Navlog part">
                      {TABS.map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={tab === id}
                          className={tab === id ? 'active' : ''}
                          onClick={() => setTab(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </nav>
                    {tab === 'legs' ? (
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
                        tab={tab}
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
          <EmptyState
            missing={missing}
            first={db.navlogs.length === 0}
            onCreate={create}
            onAircraft={() => setAircraftOpen(true)}
          />
        )}
      </main>
      <HelpLayer />
      <AircraftDialog open={aircraftOpen} onClose={() => setAircraftOpen(false)} />
      <DataDialog open={dataOpen} onClose={() => setDataOpen(false)} current={navlog} />
      <SettingsDialog
        open={settings !== null}
        error={settings?.error}
        onClose={() => setSettings(null)}
        onAeroKeyChange={aeroKeyChanged}
        forecastEnabled={forecastEnabled}
        onForecastEnabledChange={changeForecastEnabled}
        forecast={forecast}
        navlog={navlog}
        computed={computed}
      />
    </>
  );
}

/** What the main area shows without a navlog: a notice for a dead link, the first steps for a new user. */
function EmptyState({
  missing,
  first,
  onCreate,
  onAircraft,
}: {
  missing: boolean;
  first: boolean;
  onCreate: () => void;
  onAircraft: () => void;
}) {
  if (missing)
    return (
      <p className="hint empty">
        This link leads to a navlog that is not stored in this browser. Navlogs are kept on the
        device they were made on; export and import carries them over.
      </p>
    );
  if (!first)
    return <p className="hint empty">Choose a navlog in the top bar, or create one with New.</p>;
  return (
    <div className="empty start">
      <h2>Plan a VFR flight</h2>
      <ol>
        <li>
          <b>Add your aircraft</b>: its speeds, rate of climb, fuel flow and compass deviation card.
        </li>
        <li>
          <b>Create a navlog</b> and click on the map to place the waypoints. Drag them to move
          them.
        </li>
        <li>
          <b>Enter what you know</b>: the weather at the waypoints where you have a forecast, the
          fuel on board in the Fuel tab. The log computes the rest.
        </li>
        <li>
          <b>Print</b> the sheet, or save it as a PDF.
        </li>
      </ol>
      <p className="hint">
        Every field and number explains itself: rest the pointer on it, or tap it or the ⓘ next to
        it on a phone. Nothing leaves this browser; export keeps a backup.
      </p>
      <div className="start-actions">
        <button type="button" onClick={onAircraft}>
          Aircraft
        </button>
        <button type="button" className="primary" onClick={onCreate}>
          New navlog
        </button>
      </div>
    </div>
  );
}
