// Aeronautical overlay from the OpenAIP vector tiles: airspaces, airports, navaids, reporting points.
// PROTOTYPE: the layer and property names are read off the tiles, not from published documentation.

import type { LayerSpecification, Map as MlMap, PointLike } from 'maplibre-gl';

const SOURCE = 'openaip';
// OpenAIP refuses tile requests from a browser without a key (403). The users bring their own (free with
// an OpenAIP account); it is kept in localStorage and goes nowhere but into the tile URLs.
const KEY_KEY = 'navlog.openaipKey';
export const readAeroKey = () => localStorage.getItem(KEY_KEY) ?? '';
const tiles = (key: string) =>
  `https://api.tiles.openaip.net/api/data/openaip/{z}/{x}/{y}.pbf?apiKey=${encodeURIComponent(key)}`;

const FONT = ['Noto Sans Regular'];
const RED = '#b91c1c';
const BLUE = '#1d4ed8';
const PURPLE = '#7e22ce';
const GREY = '#475569';

const type = ['get', 'type'];
const NO_GO = ['restricted', 'danger', 'prohibited', 'tra', 'tsa', 'tfr'];
const CONTROLLED = ['ctr', 'tma', 'cta', 'atz', 'matz', 'htz'];
const RADIO = ['rmz', 'tmz', 'tiz', 'tia'];
// Airways and the en-route sectors only clutter a VFR map, and so does anything that starts at FL 195 or above.
const HIDDEN = ['awy', 'fir', 'uir', 'acc_sector', 'fis_sector', 'lta', 'uta'];
const RELEVANT = [
  'all',
  ['!', ['in', type, ['literal', HIDDEN]]],
  [
    '!',
    ['all', ['==', ['get', 'lower_limit_unit'], 'FL'], ['>=', ['get', 'lower_limit_value'], 195]],
  ],
];
const COLOR = [
  'match',
  type,
  NO_GO,
  RED,
  [...CONTROLLED, ...RADIO],
  BLUE,
  ['overflight_restriction', 'alert', 'warning', 'protected'],
  PURPLE,
  GREY,
];
const halo = { 'text-halo-color': '#fff', 'text-halo-width': 1.4 };

// The expressions above are plain arrays; the style types cannot be inferred from them, so the list is cast once.
const LAYERS = [
  {
    id: 'aero-airspace-fill',
    type: 'fill',
    'source-layer': 'airspaces',
    filter: RELEVANT,
    paint: {
      'fill-color': COLOR,
      'fill-opacity': ['match', type, [...NO_GO, 'ctr'], 0.12, RADIO, 0.06, 0.03],
    },
  },
  {
    id: 'aero-airspace-line',
    type: 'line',
    'source-layer': 'airspaces',
    filter: ['all', RELEVANT, ['!', ['in', type, ['literal', ['ctr', ...RADIO]]]]],
    paint: {
      'line-color': COLOR,
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.6],
      'line-opacity': 0.85,
    },
  },
  {
    id: 'aero-airspace-line-dashed',
    type: 'line',
    'source-layer': 'airspaces',
    filter: ['in', type, ['literal', ['ctr', ...RADIO]]],
    paint: {
      'line-color': COLOR,
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10, 2.2],
      'line-dasharray': ['match', type, 'ctr', ['literal', [5, 2]], ['literal', [1.5, 1.5]]],
    },
  },
  {
    id: 'aero-airspace-label',
    type: 'symbol',
    'source-layer': 'airspaces',
    minzoom: 8,
    filter: RELEVANT,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 350,
      'text-field': ['get', 'name_label'],
      'text-font': FONT,
      'text-size': 10.5,
      'text-offset': [0, 0.9],
      'text-letter-spacing': 0.03,
    },
    paint: { 'text-color': COLOR, ...halo },
  },
  {
    id: 'aero-reporting-point',
    type: 'symbol',
    'source-layer': 'reporting_points',
    minzoom: 8.5,
    layout: {
      'text-field': ['concat', '▲ ', ['get', 'name']],
      'text-font': FONT,
      'text-size': 11,
      'text-anchor': 'left',
      'text-offset': [-0.45, 0],
    },
    paint: { 'text-color': BLUE, ...halo },
  },
  {
    id: 'aero-navaid',
    type: 'circle',
    'source-layer': 'navaids',
    minzoom: 7,
    paint: {
      'circle-radius': 4,
      'circle-color': '#fff',
      'circle-stroke-color': GREY,
      'circle-stroke-width': 2,
    },
  },
  {
    id: 'aero-navaid-label',
    type: 'symbol',
    'source-layer': 'navaids',
    minzoom: 8,
    layout: {
      'text-field': ['get', 'identifier'],
      'text-font': FONT,
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 0.6],
    },
    paint: { 'text-color': GREY, ...halo },
  },
  {
    id: 'aero-airport',
    type: 'circle',
    'source-layer': 'airports',
    minzoom: 6,
    filter: ['!=', type, 'ad_closed'],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 10, 5],
      'circle-color': ['case', ['has', 'icao_code'], BLUE, '#fff'],
      'circle-stroke-color': ['case', ['has', 'icao_code'], '#fff', BLUE],
      'circle-stroke-width': 1.5,
    },
  },
  {
    id: 'aero-airport-label',
    type: 'symbol',
    'source-layer': 'airports',
    minzoom: 7.5,
    filter: ['!=', type, 'ad_closed'],
    layout: {
      'text-field': [
        'step',
        ['zoom'],
        ['coalesce', ['get', 'icao_code'], ['get', 'name']],
        9.5,
        ['get', 'name_label_full'],
      ],
      'text-font': FONT,
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 0.7],
      'text-max-width': 14,
    },
    paint: { 'text-color': '#1e3a8a', ...halo },
  },
] as unknown as LayerSpecification[];

/**
 * Shows or hides the overlay. The source is only added the first time it is switched on with a key
 * stored, so that nothing is requested from OpenAIP until then. The layers go below `before` (the route).
 */
export function setAeroVisible(map: MlMap, on: boolean, before: string) {
  if (!map.getSource(SOURCE)) {
    const key = readAeroKey();
    if (!on || !key) return;
    map.addSource(SOURCE, {
      type: 'vector',
      tiles: [tiles(key)],
      minzoom: 4,
      maxzoom: 12,
      attribution:
        '<a href="https://www.openaip.net">OpenAIP</a> (CC BY-NC 4.0), not for navigation',
    });
    for (const l of LAYERS) map.addLayer({ ...l, source: SOURCE } as LayerSpecification, before);
  }
  for (const l of LAYERS) map.setLayoutProperty(l.id, 'visibility', on ? 'visible' : 'none');
}

/** Stores another key, or none for an empty one, and drops the overlay that was loaded with the old one. */
export function setAeroKey(map: MlMap, key: string) {
  if (key) localStorage.setItem(KEY_KEY, key);
  else localStorage.removeItem(KEY_KEY);
  if (!map.getSource(SOURCE)) return;
  for (const l of LAYERS) map.removeLayer(l.id);
  map.removeSource(SOURCE);
}

/** Whether a map error is OpenAIP turning the key down. */
export function isAeroKeyError(e: { sourceId?: string; error?: { status?: number } }) {
  return e.sourceId === SOURCE && (e.error?.status === 401 || e.error?.status === 403);
}

export interface AeroInfo {
  title: string;
  detail: string;
}

/** The airspaces that cover a point of the screen and the airport, navaid or reporting point under it. */
export function aeroInfoAt(map: MlMap, point: { x: number; y: number }): AeroInfo[] {
  if (!map.getLayer('aero-airspace-fill')) return [];
  const box: [PointLike, PointLike] = [
    [point.x - 8, point.y - 8],
    [point.x + 8, point.y + 8],
  ];
  const features = [
    ...map.queryRenderedFeatures(box, {
      layers: ['aero-airport', 'aero-navaid', 'aero-reporting-point'],
    }),
    ...map.queryRenderedFeatures([point.x, point.y], { layers: ['aero-airspace-fill'] }),
  ];
  // A feature that crosses a tile border comes back once per tile.
  const seen = new Set<string>();
  const out: AeroInfo[] = [];
  for (const f of features) {
    const p = f.properties as Record<string, unknown>;
    const id = String(p.source_id);
    if (seen.has(id)) continue;
    seen.add(id);
    const text = (k: string) => (typeof p[k] === 'string' ? p[k] : '');
    if (p.feature_type === 'airspace') {
      const cls = text('icao_class');
      out.push({
        title: text('name'),
        detail:
          text('name_label') +
          (cls && cls !== 'unclassified' ? `, class ${cls.toUpperCase()}` : ''),
      });
    } else {
      const [first = '', ...rest] = (text('name_label_full') || text('name')).trim().split('\n');
      out.push({ title: first, detail: rest.join(' · ').trim() });
    }
  }
  return out;
}
