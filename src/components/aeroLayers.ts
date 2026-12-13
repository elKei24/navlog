// Aeronautical overlay from the OpenAIP vector tiles: airspaces, airports, navaids, reporting points.
// The tile endpoint, the key and the zoom range are documented in the Tiles API reference at
// https://docs.openaip.net (the Swagger schema at https://api.tiles.openaip.net/api/system/specs/v1/schema.json).
// The layers and their properties are not: they come from OpenAIP's own style
// (https://api.tiles.openaip.net/api/styles/openaip-default-style.json) and the live tiles, and
// `aeroLayers.live.test.ts` checks that the tiles still carry them.

import type {
  LayerSpecification,
  Map as MlMap,
  PointLike,
  VectorSourceSpecification,
} from 'maplibre-gl';

const SOURCE = 'openaip';
// OpenAIP refuses tile requests from a browser without a key (403). The users bring their own (free with
// an OpenAIP account); it is kept in localStorage and goes nowhere but into the tile URLs.
const KEY_KEY = 'navlog.openaipKey';
export const readAeroKey = () => localStorage.getItem(KEY_KEY) ?? '';
/** The tile URL template with the key, as MapLibre takes it. */
export const tileUrl = (key: string) =>
  `https://api.tiles.openaip.net/api/data/openaip/{z}/{x}/{y}.pbf?apiKey=${encodeURIComponent(key)}`;

/**
 * The source. The tiles hold everything down to zoom 2, but a tile at zoom 4 is 2.5 MB (8 MB decoded)
 * and one at zoom 5 still 0.75 MB, so the overlay starts at zoom 6 (350 kB a tile, about 500 km across
 * the screen), where airspaces become readable anyway. Beyond zoom 12 the service answers 204.
 */
export const aeroSource = (key: string): VectorSourceSpecification => ({
  type: 'vector',
  tiles: [tileUrl(key)],
  minzoom: 6,
  maxzoom: 12,
  attribution: '<a href="https://www.openaip.net">OpenAIP</a> (CC BY-NC 4.0), not for navigation',
});

const FONT = ['Noto Sans Regular'];
const RED = '#b91c1c';
const BLUE = '#1d4ed8';
const PURPLE = '#7e22ce';
const GREY = '#475569';

const type = ['get', 'type'];
const NO_GO = ['restricted', 'danger', 'prohibited', 'tra', 'tsa', 'tfr'];
const CONTROLLED = ['ctr', 'tma', 'cta', 'atz', 'matz', 'htz'];
const RADIO = ['rmz', 'tmz', 'tiz', 'tia'];
// Areas to know about but not forbidden: overflight restrictions, alert and warning areas, military
// training areas and routes.
const CAUTION = ['overflight_restriction', 'alert', 'warning', 'protected', 'mta', 'mtr', 'mrt'];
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
const COLOR = ['match', type, NO_GO, RED, [...CONTROLLED, ...RADIO], BLUE, CAUTION, PURPLE, GREY];
const halo = { 'text-halo-color': '#fff', 'text-halo-width': 1.4 };

// The expressions above are plain arrays; the style types cannot be inferred from them, so the list is cast once.
// `aeroLayers.test.ts` validates it against the style specification.
export const AERO_LAYERS = [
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
      // The class and the vertical limits, like "E 2500 FT GND - FL100".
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
  // Airports with an ICAO code from zoom 6; the airfields, gliding sites and heliports without one, of
  // which southern Germany alone has hundreds, from zoom 8.5.
  {
    id: 'aero-airport',
    type: 'circle',
    'source-layer': 'airports',
    minzoom: 6,
    filter: ['all', ['!=', type, 'ad_closed'], ['has', 'icao_code']],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 10, 5],
      'circle-color': BLUE,
      'circle-stroke-color': '#fff',
      'circle-stroke-width': 1.5,
    },
  },
  {
    id: 'aero-airfield',
    type: 'circle',
    'source-layer': 'airports',
    minzoom: 8.5,
    filter: ['all', ['!=', type, 'ad_closed'], ['!', ['has', 'icao_code']]],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 8.5, 3, 10, 4.5],
      'circle-color': '#fff',
      'circle-stroke-color': BLUE,
      'circle-stroke-width': 1.5,
    },
  },
  {
    id: 'aero-airport-label',
    type: 'symbol',
    'source-layer': 'airports',
    minzoom: 7.5,
    filter: ['all', ['!=', type, 'ad_closed'], ['has', 'icao_code']],
    layout: {
      // The ICAO code alone while zoomed out, the name below it from zoom 9.5. OpenAIP's own label text
      // adds the elevation and the runway length in metres; those are left to the details popup.
      'text-field': [
        'step',
        ['zoom'],
        ['get', 'icao_code'],
        9.5,
        ['concat', ['get', 'icao_code'], '\n', ['get', 'name']],
      ],
      'text-font': FONT,
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 0.7],
      'text-max-width': 14,
    },
    paint: { 'text-color': '#1e3a8a', ...halo },
  },
  {
    id: 'aero-airfield-label',
    type: 'symbol',
    'source-layer': 'airports',
    minzoom: 10,
    filter: ['all', ['!=', type, 'ad_closed'], ['!', ['has', 'icao_code']]],
    layout: {
      'text-field': ['get', 'name'],
      'text-font': FONT,
      'text-size': 10.5,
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
    map.addSource(SOURCE, aeroSource(key));
    for (const l of AERO_LAYERS)
      map.addLayer({ ...l, source: SOURCE } as LayerSpecification, before);
  }
  for (const l of AERO_LAYERS) map.setLayoutProperty(l.id, 'visibility', on ? 'visible' : 'none');
}

/** Stores another key, or none for an empty one. */
export function storeAeroKey(key: string) {
  if (key) localStorage.setItem(KEY_KEY, key);
  else localStorage.removeItem(KEY_KEY);
}

/** Drops the overlay, so that `setAeroVisible` builds it again with the key stored now. */
export function resetAero(map: MlMap) {
  if (!map.getSource(SOURCE)) return;
  for (const l of AERO_LAYERS) map.removeLayer(l.id);
  map.removeSource(SOURCE);
}

export const KEY_REJECTED = 'OpenAIP did not accept this key. Check it, or remove it.';

/** Whether a map error is OpenAIP turning the key down. */
export function isAeroKeyError(e: { sourceId?: string; error?: { status?: number } }) {
  return e.sourceId === SOURCE && (e.error?.status === 401 || e.error?.status === 403);
}

export type AeroKeyCheck = 'ok' | 'rejected' | 'unreachable';

// A small tile (about 1 kB) over southern Germany, inside the data, for checking a key.
const PROBE_TILE = '12/2178/1422';

/**
 * Asks OpenAIP whether it accepts the key, with one small tile. A good key gets a 200 (or a 204 beyond
 * the zoom range), no key a 403. A key OpenAIP does not know gets a 404 ("Failed to load user
 * permissions"), which MapLibre takes for a tile without data and swallows without an error event, so
 * the key cannot be checked from the map alone. Anything else, including no network, is `unreachable`
 * and says nothing about the key.
 *
 * The service checks the key only on requests that carry an `Origin` header, as a browser's do; a test
 * running outside a browser passes a `fetch` that sets one.
 */
export async function checkAeroKey(
  key: string,
  fetchFn: typeof fetch = fetch,
): Promise<AeroKeyCheck> {
  try {
    const res = await fetchFn(tileUrl(key).replace('{z}/{x}/{y}', PROBE_TILE));
    if (res.ok) return 'ok';
    return [401, 403, 404].includes(res.status) ? 'rejected' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}

export interface AeroInfo {
  title: string;
  detail: string;
}

/** OpenAIP labels elevations in metres; the navlog works in feet. */
const feet = (text: string) =>
  text.replace(/(\d+) m MSL/g, (_, m: string) => `${Math.round(Number(m) / 0.3048)} ft MSL`);

/** The airspaces that cover a point of the screen and the airport, navaid or reporting point under it. */
export function aeroInfoAt(map: MlMap, point: { x: number; y: number }): AeroInfo[] {
  if (!map.getLayer('aero-airspace-fill')) return [];
  const box: [PointLike, PointLike] = [
    [point.x - 8, point.y - 8],
    [point.x + 8, point.y + 8],
  ];
  const features = [
    ...map.queryRenderedFeatures(box, {
      layers: ['aero-airport', 'aero-airfield', 'aero-navaid', 'aero-reporting-point'],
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
      // The full label is the name plus lines with the elevation, frequency or runway length; for an
      // airport the elevation comes first. The name is taken out and the rest kept as the detail.
      const name = text('name');
      const lines = text('name_label_full')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && l !== name);
      const code = text('icao_code');
      out.push({ title: code ? `${code} ${name}` : name, detail: feet(lines.join(' · ')) });
    }
  }
  return out;
}
