import type { FeatureCollection } from 'geojson';
import { LngLatBounds, Map as MlMap, Marker, NavigationControl, ScaleControl, setWorkerUrl, type GeoJSONSource, type IControl, type MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre builds its worker URL from import.meta.url, which does not survive bundling.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { fmtHeading, round } from '../model/compute';
import type { Navlog, Waypoint } from '../model/types';
import { insertWaypoint } from '../model/waypoints';
import { bearingDeg, distanceNm, midpoint } from '../nav/geo';

setWorkerUrl(workerUrl);

const VIEW_KEY = 'navlog.mapview';
const TOPO_KEY = 'navlog.topo';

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
        geometry: { type: 'LineString', coordinates: [[from.lon, from.lat], [to.lon, to.lat]] },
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
      const tc = bearingDeg(from, to);
      const m = midpoint(from, to);
      return {
        type: 'Feature',
        properties: { label: `${fmtHeading(tc)}°  ${round(distanceNm(from, to), 1)} NM`, rotate: tc <= 180 ? tc - 90 : tc + 90 },
        geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
      };
    }),
  };
}

/** Button that toggles the OpenTopoMap overlay. */
class TopoControl implements IControl {
  private container!: HTMLDivElement;
  constructor(private readonly onToggle: (on: boolean) => void, private on: boolean) {}
  onAdd() {
    this.container = document.createElement('div');
    this.container.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    const b = document.createElement('button');
    b.type = 'button';
    b.title = 'Toggle topographic map';
    b.textContent = '⛰';
    b.className = this.on ? 'active' : '';
    b.onclick = () => {
      this.on = !this.on;
      b.className = this.on ? 'active' : '';
      this.onToggle(this.on);
    };
    this.container.appendChild(b);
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
  // The map's event handlers are registered once, so they read the latest props from a ref.
  const stateRef = useRef({ navlog, selectedId, onSelect, onChange });
  stateRef.current = { navlog, selectedId, onSelect, onChange };

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as { center: [number, number]; zoom: number } | null;
    const map = new MlMap({
      container: containerRef.current!,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: saved?.center ?? [0, 40.5],
      zoom: saved?.zoom ?? 7,
      maxZoom: 17,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ visualizePitch: false }));
    map.addControl(new ScaleControl({ unit: 'nautical' }));
    map.addControl(
      new TopoControl((on) => {
        map.setLayoutProperty('topo', 'visibility', on ? 'visible' : 'none');
        localStorage.setItem(TOPO_KEY, on ? '1' : '0');
      }, localStorage.getItem(TOPO_KEY) === '1'),
    );
    map.on('load', () => {
      map.addSource('topo', {
        type: 'raster',
        tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 16,
        attribution: '© <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
      });
      map.addLayer({ id: 'topo', type: 'raster', source: 'topo', layout: { visibility: localStorage.getItem(TOPO_KEY) === '1' ? 'visible' : 'none' } });
      map.addSource('route', { type: 'geojson', data: routeGeoJson([]) });
      map.addLayer({ id: 'route-hit', type: 'line', source: 'route', paint: { 'line-width': 18, 'line-opacity': 0 } });
      map.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-width': 6, 'line-color': '#fff', 'line-opacity': 0.8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-width': 3, 'line-color': '#c026d3' }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      map.addSource('route-labels', { type: 'geojson', data: labelGeoJson([]) });
      map.addLayer({
        id: 'route-label', type: 'symbol', source: 'route-labels',
        layout: {
          'text-field': ['get', 'label'], 'text-size': 12, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, -1],
          'text-rotate': ['get', 'rotate'], 'text-rotation-alignment': 'map', 'text-pitch-alignment': 'map', 'text-allow-overlap': true,
        },
        paint: { 'text-color': '#86198f', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
      });
      setLoaded(true);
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
      const { navlog: next, waypoint } = insertWaypoint(navlog, index, { lat: round(e.lngLat.lat, 5), lon: round(e.lngLat.lng, 5) });
      onChange(next);
      onSelect(waypoint.id);
    });
    map.on('mouseenter', 'route-hit', () => (map.getCanvas().style.cursor = 'copy'));
    map.on('mouseleave', 'route-hit', () => (map.getCanvas().style.cursor = ''));
    map.on('moveend', () => {
      const c = map.getCenter();
      localStorage.setItem(VIEW_KEY, JSON.stringify({ center: [c.lng, c.lat], zoom: map.getZoom() }));
    });
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
      setLoaded(false);
    };
  }, []);

  // Keep the route line and the markers in sync with the waypoints.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const wps = navlog.waypoints;
    (map.getSource('route') as GeoJSONSource).setData(routeGeoJson(wps));
    (map.getSource('route-labels') as GeoJSONSource).setData(labelGeoJson(wps));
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
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          stateRef.current.onSelect(wp.id);
        });
        m = new Marker({ element: el, draggable: true, anchor: 'center' }).setLngLat([wp.lon, wp.lat]).addTo(map);
        m.on('drag', () => {
          // Live preview of the route while dragging, without saving on every move.
          const { navlog } = stateRef.current;
          const ll = m!.getLngLat();
          const moved = navlog.waypoints.map((w) => (w.id === wp.id ? { ...w, lat: ll.lat, lon: ll.lng } : w));
          (map.getSource('route') as GeoJSONSource).setData(routeGeoJson(moved));
          (map.getSource('route-labels') as GeoJSONSource).setData(labelGeoJson(moved));
        });
        m.on('dragend', () => {
          const { navlog, onChange, onSelect } = stateRef.current;
          const ll = m!.getLngLat();
          onChange({ ...navlog, waypoints: navlog.waypoints.map((w) => (w.id === wp.id ? { ...w, lat: round(ll.lat, 5), lon: round(ll.lng, 5) } : w)) });
          onSelect(wp.id);
        });
        markers.set(wp.id, m);
      }
      const cur = m.getLngLat();
      if (cur.lng !== wp.lon || cur.lat !== wp.lat) m.setLngLat([wp.lon, wp.lat]);
      const el = m.getElement();
      el.classList.toggle('selected', wp.id === selectedId);
      el.classList.toggle('endpoint', i === 0 || i === wps.length - 1);
      el.querySelector('.wp-label')!.innerHTML = `<b>${escapeHtml(wp.name)}</b><small>${wp.altitude} ft</small>`;
      el.style.zIndex = wp.id === selectedId ? '2' : '1';
    });
  }, [navlog.waypoints, selectedId, loaded]);

  // Show the whole route when another navlog is opened.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || navlog.waypoints.length === 0) return;
    const b = new LngLatBounds();
    for (const w of navlog.waypoints) b.extend([w.lon, w.lat]);
    map.fitBounds(b, { padding: 60, maxZoom: 12, duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navlog.id, loaded]);

  return (
    <div className="map-wrap">
      <div ref={containerRef} className="map" />
      <div className="map-hint">
        {navlog.waypoints.length === 0
          ? 'Click on the map to place the first waypoint.'
          : 'Click to add a waypoint after the selected one, click on a leg to insert, drag markers to move.'}
      </div>
    </div>
  );
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
