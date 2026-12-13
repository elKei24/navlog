import {
  latest,
  validateStyleMin,
  type StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec';
import type { Map as MlMap, MapGeoJSONFeature } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import {
  AERO_LAYERS,
  aeroInfoAt,
  aeroSource,
  checkAeroKey,
  isAeroKeyError,
  tileUrl,
} from './aeroLayers';

describe('the overlay style', () => {
  it('is valid against the style specification', () => {
    const style: StyleSpecification = {
      version: 8,
      glyphs: 'https://example.org/{fontstack}/{range}.pbf',
      sources: { openaip: aeroSource('k') },
      layers: AERO_LAYERS.map((l) => ({ ...l, source: 'openaip' })),
    };
    expect(validateStyleMin(style, latest).map((e) => e.message)).toEqual([]);
  });

  it('puts the key into the tile URL, escaped', () => {
    expect(tileUrl('a b&c')).toBe(
      'https://api.tiles.openaip.net/api/data/openaip/{z}/{x}/{y}.pbf?apiKey=a%20b%26c',
    );
    expect(aeroSource('k').tiles).toEqual([tileUrl('k')]);
  });
});

describe('isAeroKeyError', () => {
  it('is a 401 or 403 from the OpenAIP source', () => {
    expect(isAeroKeyError({ sourceId: 'openaip', error: { status: 403 } })).toBe(true);
    expect(isAeroKeyError({ sourceId: 'openaip', error: { status: 401 } })).toBe(true);
    expect(isAeroKeyError({ sourceId: 'openaip', error: { status: 500 } })).toBe(false);
    expect(isAeroKeyError({ sourceId: 'satellite', error: { status: 403 } })).toBe(false);
    expect(isAeroKeyError({})).toBe(false);
  });
});

describe('checkAeroKey', () => {
  const answering = (status: number) => {
    const urls: string[] = [];
    const fetchFn = ((url: string) => {
      urls.push(url);
      return Promise.resolve(new Response(null, { status }));
    }) as unknown as typeof fetch;
    return { urls, fetchFn };
  };

  it('requests one tile with the key', async () => {
    const { urls, fetchFn } = answering(200);
    await checkAeroKey('k', fetchFn);
    expect(urls).toEqual([
      'https://api.tiles.openaip.net/api/data/openaip/12/2178/1422.pbf?apiKey=k',
    ]);
  });

  it('accepts a tile or an empty tile', async () => {
    expect(await checkAeroKey('k', answering(200).fetchFn)).toBe('ok');
    expect(await checkAeroKey('k', answering(204).fetchFn)).toBe('ok');
  });

  it('reads a 404 as a rejected key, like a 401 or 403', async () => {
    expect(await checkAeroKey('k', answering(404).fetchFn)).toBe('rejected');
    expect(await checkAeroKey('k', answering(403).fetchFn)).toBe('rejected');
    expect(await checkAeroKey('k', answering(401).fetchFn)).toBe('rejected');
  });

  it('does not judge the key when the service is down or unreachable', async () => {
    expect(await checkAeroKey('k', answering(503).fetchFn)).toBe('unreachable');
    const failing = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    expect(await checkAeroKey('k', failing)).toBe('unreachable');
  });
});

describe('aeroInfoAt', () => {
  const feature = (properties: Record<string, unknown>) =>
    ({ properties }) as unknown as MapGeoJSONFeature;
  /** A map whose two queries (points, then airspaces) both return the given features. */
  const mapWith = (features: MapGeoJSONFeature[], hasOverlay = true) =>
    ({
      getLayer: () => (hasOverlay ? {} : undefined),
      queryRenderedFeatures: () => features,
    }) as unknown as MlMap;
  // Property shapes as the live tiles have them.
  const airport = feature({
    source_id: 'a1',
    feature_type: 'airport',
    name: 'STARNBERG-LANDSTETTEN',
    name_label_full: ' 685 m MSL\nSTARNBERG-LANDSTETTEN\n 530 m',
    type: 'light_aircraft',
  });
  const airportWithCode = feature({
    source_id: 'a2',
    feature_type: 'airport',
    name: 'INGOLSTADT MANCHING',
    name_label_full: ' 367 m MSL\nINGOLSTADT MANCHING\n 2940 m',
    icao_code: 'ETSI',
  });
  const navaid = feature({
    source_id: 'n1',
    feature_type: 'navaid',
    identifier: 'IGL',
    name: 'INGOLSTADT',
    name_label_full: 'INGOLSTADT\n111.400 MHz IGL 51X ',
  });
  const reportingPoint = feature({
    source_id: 'r1',
    feature_type: 'reportingPoint',
    name: 'NOVEMBER',
  });
  const airspace = feature({
    source_id: 's1',
    feature_type: 'airspace',
    name: 'MUENCHEN',
    name_label: 'D 1000 FT GND - FL100',
    icao_class: 'd',
    type: 'tma',
  });
  const unclassified = feature({
    source_id: 's2',
    feature_type: 'airspace',
    name: 'ED-R 137',
    name_label: 'GND - 3000 FT MSL',
    icao_class: 'unclassified',
    type: 'restricted',
  });

  it('is empty without the overlay', () => {
    expect(aeroInfoAt(mapWith([airspace], false), { x: 1, y: 1 })).toEqual([]);
  });

  it('names an airport with its code and converts its elevation to feet', () => {
    expect(aeroInfoAt(mapWith([airport, airportWithCode]), { x: 1, y: 1 })).toEqual([
      { title: 'STARNBERG-LANDSTETTEN', detail: '2247 ft MSL · 530 m' },
      { title: 'ETSI INGOLSTADT MANCHING', detail: '1204 ft MSL · 2940 m' },
    ]);
  });

  it('describes navaids, reporting points and airspaces', () => {
    expect(
      aeroInfoAt(mapWith([navaid, reportingPoint, airspace, unclassified]), { x: 1, y: 1 }),
    ).toEqual([
      { title: 'INGOLSTADT', detail: '111.400 MHz IGL 51X' },
      { title: 'NOVEMBER', detail: '' },
      { title: 'MUENCHEN', detail: 'D 1000 FT GND - FL100, class D' },
      { title: 'ED-R 137', detail: 'GND - 3000 FT MSL' },
    ]);
  });

  it('lists a feature that comes back from several tiles once', () => {
    expect(aeroInfoAt(mapWith([airspace, airspace]), { x: 1, y: 1 })).toHaveLength(1);
  });
});
