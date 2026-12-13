import type { FeatureCollection } from 'geojson';
import {
  LngLatBounds,
  Map as MlMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
  type IControl,
  type MapMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre builds its worker URL from import.meta.url, which does not survive bundling.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fmtHeading, round } from '../model/compute';
import type { Navlog, Waypoint } from '../model/types';
import { DEFAULT_NAME, defaultName, effectiveAltitudes, insertWaypoint } from '../model/waypoints';
import { AeroKeyDialog } from './AeroKeyDialog';
import {
  aeroInfoAt,
  checkAeroKey,
  isAeroKeyError,
  readAeroKey,
  setAeroKey,
  setAeroVisible,
} from './aeroLayers';
import { inferPlaceName } from './placeName';
import { rhumbLine, rhumbMidpoint } from '../nav/geo';

setWorkerUrl(workerUrl);

const VIEW_KEY = 'navlog.mapview';
const BASEMAP_KEY = 'navlog.basemap';
const LABELS_KEY = 'navlog.labels';
const AERO_KEY = 'navlog.aero';
const KEY_REJECTED = 'OpenAIP did not accept this key. Check it, or remove it.';

interface Props {
  navlog: Navlog;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (navlog: Navlog) => void;
}

function routeGeoJson(wps: Waypoint[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: wps.slice(1).map((to, i) => {
      const from = wps[i]!;
      return {
        type: 'Feature',
        properties: { leg: i },
        geometry: {
          type: 'LineString',
          coordinates: [
            [from.lon, from.lat],
            [to.lon, to.lat],
          ],
        },
      };
    }),
  };
}

/** One label per leg at its midpoint, rotated along the leg so it reads left to right. */
function labelGeoJson(wps: Waypoint[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: wps.slice(1).map((to, i) => {
      const from = wps[i]!;
      const { bearing: tc, distance } = rhumbLine(from, to);
      const m = rhumbMidpoint(from, to);
      return {
        type: 'Feature',
        properties: {
          label: `${fmtHeading(tc)}°  ${round(distance, 1)} NM`,
          rotate: tc <= 180 ? tc - 90 : tc + 90,
        },
        geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
      };
    }),
  };
}

type Basemap = 'satellite' | 'streets' | 'topo';
const BASEMAPS: { id: Basemap; label: string; title: string }[] = [
  { id: 'satellite', label: 'Sat', title: 'Satellite imagery' },
  { id: 'streets', label: 'Map', title: 'Street map' },
  { id: 'topo', label: 'Topo', title: 'Topographic map' },
];
const readBasemap = (): Basemap => {
  const v = localStorage.getItem(BASEMAP_KEY);
  return v === 'streets' || v === 'topo' ? v : 'satellite';
};

/** Buttons that switch between the satellite, street and topographic base maps. */
class BasemapControl implements IControl {
  private container!: HTMLDivElement;
  constructor(
    private readonly onChange: (b: Basemap) => void,
    private current: Basemap,
  ) {}
  onAdd() {
    this.container = document.createElement('div');
    this.container.className = 'maplibregl-ctrl maplibregl-ctrl-group basemap-ctrl';
    for (const b of BASEMAPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = b.title;
      btn.textContent = b.label;
      btn.className = b.id === this.current ? 'active' : '';
      btn.onclick = () => {
        this.current = b.id;
        for (const other of this.container.querySelectorAll('button'))
          other.className = other === btn ? 'active' : '';
        this.onChange(b.id);
      };
      this.container.appendChild(btn);
    }
    return this.container;
  }
  onRemove() {
    this.container.remove();
  }
}

/** A single on/off button, for the labels of the base map and for the aeronautical overlay. */
class ToggleControl implements IControl {
  private container!: HTMLDivElement;
  constructor(
    private readonly className: string,
    private readonly label: string,
    private readonly title: string,
    private readonly onToggle: (on: boolean) => void,
    private on: boolean,
    /** A second, plain button in the same group. */
    private readonly extra?: { label: string; title: string; onClick: () => void },
  ) {}
  private btn?: HTMLButtonElement;
  /** Sets the state from outside, without calling `onToggle`. */
  set(on: boolean) {
    this.on = on;
    if (!this.btn) return;
    this.btn.className = on ? 'active' : '';
    this.btn.setAttribute('aria-pressed', String(on));
  }
  onAdd() {
    this.container = document.createElement('div');
    this.container.className = `maplibregl-ctrl maplibregl-ctrl-group ${this.className}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = this.title;
    btn.textContent = this.label;
    btn.className = this.on ? 'active' : '';
    btn.setAttribute('aria-pressed', String(this.on));
    btn.onclick = () => {
      this.set(!this.on);
      this.onToggle(this.on);
    };
    this.btn = btn;
    this.container.appendChild(btn);
    if (this.extra) {
      const more = document.createElement('button');
      more.type = 'button';
      more.title = this.extra.title;
      more.textContent = this.extra.label;
      more.onclick = this.extra.onClick;
      this.container.appendChild(more);
    }
    return this.container;
  }
  onRemove() {
    this.container.remove();
  }
}

export function MapView({ navlog, selectedId, onSelect, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef(new globalThis.Map<string, Marker>());
  const [loaded, setLoaded] = useState(false);
  const aeroCtrlRef = useRef<ToggleControl | null>(null);
  // The dialog for the OpenAIP key: closed, or open with the reason when it opened by itself.
  const [keyDialog, setKeyDialog] = useState<{ error?: string } | null>(null);
  // Phones fold the hint behind a button. Until the user toggles it, it shows only for an empty route.
  const [hintOpen, setHintOpen] = useState<boolean | null>(null);
  // The map's event handlers are registered once, so they read the latest props from a ref.
  const stateRef = useRef({ navlog, selectedId, onSelect, onChange });
  useLayoutEffect(() => {
    stateRef.current = { navlog, selectedId, onSelect, onChange };
  });

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as {
      center: [number, number];
      zoom: number;
    } | null;
    const map = new MlMap({
      container: containerRef.current!,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: saved?.center ?? [0, 40.5],
      zoom: saved?.zoom ?? 7,
      maxZoom: 17,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const markers = markersRef.current;
    if (import.meta.env.DEV) (window as unknown as { __map: MlMap }).__map = map;
    map.addControl(new NavigationControl({ visualizePitch: false }));
    map.addControl(new ScaleControl({ unit: 'nautical' }));
    // Original label colours of the vector style, restored when leaving the satellite view.
    type Paint = ReturnType<MlMap['getPaintProperty']>;
    const labelPaint = new globalThis.Map<string, { color: Paint; halo: Paint; width: Paint }>();
    // The stored values came from the same properties, so they are valid; the overloads just cannot express that.
    const setPaint = (id: string, name: string, value: Paint) =>
      map.setPaintProperty(id, name as 'text-color', value as string);
    const applyBasemap = (b: Basemap) => {
      map.setLayoutProperty('satellite', 'visibility', b === 'satellite' ? 'visible' : 'none');
      map.setLayoutProperty('topo', 'visibility', b === 'topo' ? 'visible' : 'none');
      for (const [id, orig] of labelPaint) {
        setPaint(id, 'text-color', b === 'satellite' ? '#fff' : orig.color);
        setPaint(id, 'text-halo-color', b === 'satellite' ? 'rgba(0,0,0,0.75)' : orig.halo);
        setPaint(id, 'text-halo-width', b === 'satellite' ? 1.2 : orig.width);
      }
      localStorage.setItem(BASEMAP_KEY, b);
    };
    map.addControl(new BasemapControl(applyBasemap, readBasemap()));
    // Symbol layers of the base style (not the route labels), hidden together by the labels toggle.
    const baseSymbolLayers: string[] = [];
    const applyLabels = (on: boolean) => {
      for (const id of baseSymbolLayers)
        map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      localStorage.setItem(LABELS_KEY, on ? '1' : '0');
    };
    map.addControl(
      new ToggleControl(
        'labels-ctrl',
        'Aa',
        'Show or hide place names and labels',
        applyLabels,
        localStorage.getItem(LABELS_KEY) !== '0',
      ),
    );
    // Off until asked for, and it takes the user's own key: the overlay is the only thing that talks to OpenAIP.
    const applyAero = (on: boolean) => {
      if (on && !readAeroKey()) {
        aeroCtrl.set(false);
        setKeyDialog({});
        return;
      }
      localStorage.setItem(AERO_KEY, on ? '1' : '0');
      if (map.getLayer('route-hit')) setAeroVisible(map, on, 'route-hit');
      if (on) void verifyKey();
    };
    // OpenAIP answers a key it does not know with a 404, which MapLibre takes for empty tiles and
    // swallows, so the stored key is checked each time the overlay comes on.
    const verifyKey = async () => {
      if ((await checkAeroKey(readAeroKey())) !== 'rejected') return;
      aeroCtrl.set(false);
      applyAero(false);
      setKeyDialog({ error: KEY_REJECTED });
    };
    const aeroCtrl = new ToggleControl(
      'aero-ctrl',
      'Air',
      'Show or hide airspaces, airports and navaids (OpenAIP). Right-click the map for details.',
      applyAero,
      localStorage.getItem(AERO_KEY) === '1' && readAeroKey() !== '',
      {
        label: 'Key',
        title: 'Enter, change or remove the OpenAIP key',
        onClick: () => setKeyDialog({}),
      },
    );
    aeroCtrlRef.current = aeroCtrl;
    map.addControl(aeroCtrl);
    map.on('error', (e) => {
      if (!isAeroKeyError(e as Parameters<typeof isAeroKeyError>[0])) return;
      setKeyDialog({ error: KEY_REJECTED });
    });
    map.on('load', () => {
      const basemap = readBasemap();
      map.addSource('satellite', {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution:
          'Imagery © <a href="https://www.esri.com">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community',
      });
      // Below the first symbol layer, so that place names and road labels stay readable on the imagery.
      const layers = map.getStyle().layers;
      const firstSymbol = layers.find((l) => l.type === 'symbol')?.id;
      for (const l of layers) {
        if (l.type === 'symbol') baseSymbolLayers.push(l.id);
        if (l.type === 'symbol' && l.layout?.['text-field']) {
          labelPaint.set(l.id, {
            color: map.getPaintProperty(l.id, 'text-color'),
            halo: map.getPaintProperty(l.id, 'text-halo-color'),
            width: map.getPaintProperty(l.id, 'text-halo-width'),
          });
        }
      }
      map.addLayer(
        {
          id: 'satellite',
          type: 'raster',
          source: 'satellite',
          layout: { visibility: basemap === 'satellite' ? 'visible' : 'none' },
        },
        firstSymbol,
      );
      map.addSource('topo', {
        type: 'raster',
        tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 16,
        attribution: '© <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
      });
      map.addLayer({
        id: 'topo',
        type: 'raster',
        source: 'topo',
        layout: { visibility: basemap === 'topo' ? 'visible' : 'none' },
      });
      applyBasemap(basemap);
      applyLabels(localStorage.getItem(LABELS_KEY) !== '0');
      map.addSource('route', { type: 'geojson', data: routeGeoJson([]) });
      map.addLayer({
        id: 'route-hit',
        type: 'line',
        source: 'route',
        paint: { 'line-width': 18, 'line-opacity': 0 },
      });
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        paint: { 'line-width': 6, 'line-color': '#fff', 'line-opacity': 0.8 },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
      map.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        paint: { 'line-width': 3, 'line-color': '#c026d3' },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
      map.addSource('route-labels', { type: 'geojson', data: labelGeoJson([]) });
      map.addLayer({
        id: 'route-label',
        type: 'symbol',
        source: 'route-labels',
        layout: {
          'text-field': ['get', 'label'],
          'text-size': 12,
          'text-font': ['Noto Sans Regular'],
          'text-offset': [0, -1],
          'text-rotate': ['get', 'rotate'],
          'text-rotation-alignment': 'map',
          'text-pitch-alignment': 'map',
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#86198f', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
      });
      if (localStorage.getItem(AERO_KEY) === '1') {
        setAeroVisible(map, true, 'route-hit');
        void verifyKey();
      }
      setLoaded(true);
    });
    // A click places a waypoint, so the details of the overlay are on the right click (long press on Android).
    map.on('contextmenu', (e: MapMouseEvent) => {
      const info = aeroInfoAt(map, e.point);
      if (info.length === 0) return;
      const list = document.createElement('ul');
      list.className = 'aero-info';
      for (const i of info) {
        const li = document.createElement('li');
        li.append(Object.assign(document.createElement('b'), { textContent: i.title }));
        li.append(Object.assign(document.createElement('span'), { textContent: i.detail }));
        list.append(li);
      }
      new Popup({ maxWidth: '300px' }).setLngLat(e.lngLat).setDOMContent(list).addTo(map);
    });
    map.on('click', (e: MapMouseEvent) => {
      const { navlog, selectedId, onSelect, onChange } = stateRef.current;
      const hit = map.queryRenderedFeatures(e.point, { layers: ['route-hit'] })[0];
      const wps = navlog.waypoints;
      let index: number;
      if (hit) index = (hit.properties.leg as number) + 1;
      else {
        const sel = wps.findIndex((w) => w.id === selectedId);
        index = sel >= 0 ? sel + 1 : wps.length;
      }
      const at = { lat: round(e.lngLat.lat, 5), lon: round(e.lngLat.lng, 5) };
      const name = inferPlaceName(map, at);
      const { navlog: next, waypoint } = insertWaypoint(navlog, index, name ? { ...at, name } : at);
      onChange(next);
      onSelect(waypoint.id);
    });
    map.on('mouseenter', 'route-hit', () => (map.getCanvas().style.cursor = 'copy'));
    map.on('mouseleave', 'route-hit', () => (map.getCanvas().style.cursor = ''));
    // Like the compact attribution, the hint gets out of the way once the map is dragged.
    map.on('drag', () => setHintOpen(false));
    map.on('moveend', () => {
      const c = map.getCenter();
      localStorage.setItem(
        VIEW_KEY,
        JSON.stringify({ center: [c.lng, c.lat], zoom: map.getZoom() }),
      );
    });
    return () => {
      map.remove();
      mapRef.current = null;
      markers.clear();
      setLoaded(false);
    };
  }, []);

  // Keep the route line and the markers in sync with the waypoints.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const wps = navlog.waypoints;
    void (map.getSource('route') as GeoJSONSource).setData(routeGeoJson(wps));
    void (map.getSource('route-labels') as GeoJSONSource).setData(labelGeoJson(wps));
    const altitudes = effectiveAltitudes(wps);
    const markers = markersRef.current;
    for (const [id, m] of markers) {
      if (!wps.some((w) => w.id === id)) {
        m.remove();
        markers.delete(id);
      }
    }
    wps.forEach((wp, i) => {
      let m = markers.get(wp.id);
      if (!m) {
        const el = document.createElement('div');
        el.className = 'wp-marker';
        el.innerHTML = '<div class="wp-dot"></div><div class="wp-label"></div>';
        // A marker swallows mousedown, so pressing one does not take the focus from a field
        // that is being edited. Blur it here, so that it commits before the selection changes.
        el.addEventListener('pointerdown', () => {
          const active = document.activeElement;
          if (active instanceof HTMLElement && active !== map.getCanvas()) active.blur();
        });
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          stateRef.current.onSelect(wp.id);
        });
        m = new Marker({ element: el, draggable: true, anchor: 'center' })
          .setLngLat([wp.lon, wp.lat])
          .addTo(map);
        m.on('drag', () => {
          // Live preview of the route while dragging, without saving on every move.
          const { navlog } = stateRef.current;
          const ll = m!.getLngLat();
          const moved = navlog.waypoints.map((w) =>
            w.id === wp.id ? { ...w, lat: ll.lat, lon: ll.lng } : w,
          );
          void (map.getSource('route') as GeoJSONSource).setData(routeGeoJson(moved));
          void (map.getSource('route-labels') as GeoJSONSource).setData(labelGeoJson(moved));
        });
        m.on('dragend', () => {
          const { navlog, onChange, onSelect } = stateRef.current;
          const ll = m!.getLngLat();
          const at = { lat: round(ll.lat, 5), lon: round(ll.lng, 5) };
          const current = navlog.waypoints.find((w) => w.id === wp.id);
          if (!current) return;
          // A name the user never typed (a default one, or the one inferred for the old position) follows the marker.
          const automatic =
            DEFAULT_NAME.test(current.name) || current.name === inferPlaceName(map, current);
          const others = navlog.waypoints.filter((w) => w.id !== wp.id);
          const name = automatic
            ? (inferPlaceName(map, at) ??
              (DEFAULT_NAME.test(current.name) ? current.name : defaultName(others)))
            : current.name;
          onChange({
            ...navlog,
            waypoints: navlog.waypoints.map((w) => (w.id === wp.id ? { ...w, ...at, name } : w)),
          });
          onSelect(wp.id);
        });
        markers.set(wp.id, m);
      }
      const cur = m.getLngLat();
      if (cur.lng !== wp.lon || cur.lat !== wp.lat) m.setLngLat([wp.lon, wp.lat]);
      const el = m.getElement();
      el.classList.toggle('selected', wp.id === selectedId);
      el.classList.toggle('endpoint', i === 0 || i === wps.length - 1);
      el.querySelector('.wp-label')!.innerHTML =
        `<b>${escapeHtml(wp.name)}</b><small${wp.altitude === null ? ' class="inherited"' : ''}>${altitudes[i]} ft</small>`;
      el.style.zIndex = wp.id === selectedId ? '2' : '1';
    });
  }, [navlog.waypoints, selectedId, loaded]);

  // Show the whole route when another navlog is opened: once per navlog and map instance, not on
  // every edit of the route.
  const fittedRef = useRef<{ id: string; map: MlMap } | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (fittedRef.current?.id === navlog.id && fittedRef.current.map === map) return;
    fittedRef.current = { id: navlog.id, map };
    if (navlog.waypoints.length === 0) return;
    const b = new LngLatBounds();
    for (const w of navlog.waypoints) b.extend([w.lon, w.lat]);
    map.fitBounds(b, { padding: 60, maxZoom: 12, duration: 0 });
  }, [navlog.id, navlog.waypoints, loaded]);

  const showHint = hintOpen ?? navlog.waypoints.length === 0;

  return (
    <div className="map-wrap">
      <div ref={containerRef} className="map" />
      <button
        type="button"
        className="map-hint-toggle"
        aria-label="How to use the map"
        aria-expanded={showHint}
        aria-controls="map-hint"
        onClick={() => setHintOpen(!showHint)}
      >
        ?
      </button>
      <div id="map-hint" className={showHint ? 'map-hint open' : 'map-hint'}>
        {navlog.waypoints.length === 0
          ? 'Click on the map to place the first waypoint.'
          : 'Click to add a waypoint after the selected one, click on a leg to insert, drag markers to move.'}
      </div>
      <AeroKeyDialog
        open={keyDialog !== null}
        current={keyDialog ? readAeroKey() : ''}
        error={keyDialog?.error}
        onClose={() => setKeyDialog(null)}
        onSave={async (key) => {
          const map = mapRef.current;
          if (!map) return;
          if (key && (await checkAeroKey(key)) === 'rejected') {
            setKeyDialog({ error: KEY_REJECTED });
            return;
          }
          // The overlay is rebuilt with the new key, or stays away without one.
          setAeroKey(map, key);
          localStorage.setItem(AERO_KEY, key ? '1' : '0');
          if (map.getLayer('route-hit')) setAeroVisible(map, key !== '', 'route-hit');
          aeroCtrlRef.current?.set(key !== '');
          setKeyDialog(null);
        }}
      />
    </div>
  );
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
