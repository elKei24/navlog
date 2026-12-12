// Names a waypoint after the nearest named feature in the vector tiles the map has loaded.

import type { Map as MlMap } from 'maplibre-gl';
import { distanceToPathNm, insideRings, type LatLon } from '../nav/geo';

type Props = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const localName = (p: Props) => str(p['name:latin']) ?? str(p.name);

/** How far (NM) a feature of a kind may be from the click and still lend its name. */
const PLACE_REACH: Record<string, number> = {
  city: 4,
  town: 3,
  village: 2,
  hamlet: 1,
  suburb: 1,
  quarter: 0.8,
  neighbourhood: 0.8,
  island: 1.5,
  isolated_dwelling: 0.5,
};

/** Reach (NM) of a lake's name, measured from its centre line, around the lake and on its water. */
const WATER_REACH = 1.5;
const ON_WATER_REACH = 4;
/** A click on the water means the lake: its distance counts this much less than one to a shore town. */
const ON_WATER_WEIGHT = 0.25;

const SOURCES: {
  sourceLayer: string;
  reach: (p: Props, onWater: boolean) => number | undefined;
  weight?: (onWater: boolean) => number;
  name: (p: Props) => string | undefined;
}[] = [
  { sourceLayer: 'aerodrome_label', reach: () => 2, name: (p) => str(p.icao) ?? localName(p) },
  { sourceLayer: 'place', reach: (p) => PLACE_REACH[String(p.class)], name: localName },
  {
    sourceLayer: 'water_name',
    reach: (_, onWater) => (onWater ? ON_WATER_REACH : WATER_REACH),
    weight: (onWater) => (onWater ? ON_WATER_WEIGHT : 1),
    name: localName,
  },
  { sourceLayer: 'mountain_peak', reach: () => 0.7, name: localName },
];

const toLatLon = (c: number[]): LatLon => ({ lat: c[1]!, lon: c[0]! });

/** The points and lines of a geometry; a lake is labelled along its centre line, most else at a point. */
function paths(g: GeoJSON.Geometry): LatLon[][] {
  switch (g.type) {
    case 'Point':
      return [[toLatLon(g.coordinates)]];
    case 'MultiPoint':
      return g.coordinates.map((c) => [toLatLon(c)]);
    case 'LineString':
      return [g.coordinates.map(toLatLon)];
    case 'MultiLineString':
      return g.coordinates.map((line) => line.map(toLatLon));
    default:
      return [];
  }
}

/** Whether `at` is on a lake or pond of the loaded tiles. Islands are holes and count as land. */
function isOnWater(map: MlMap, at: LatLon): boolean {
  let features;
  try {
    features = map.querySourceFeatures('openmaptiles', { sourceLayer: 'water' });
  } catch {
    return false; // style not loaded yet
  }
  return features.some((f) => {
    const cls = f.properties?.class;
    if (cls !== 'lake' && cls !== 'pond') return false;
    const g = f.geometry;
    const polygons =
      g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polygons.some((rings) =>
      insideRings(
        at,
        rings.map((ring) => ring.map(toLatLon)),
      ),
    );
  });
}

/**
 * The name of the nearest aerodrome, settlement, lake or peak around `at`, weighted so that a
 * town reaches further than a hamlet and that a point on the water gets the name of the lake.
 * Only features of the tiles currently loaded are known, so the result depends on the zoom;
 * undefined when nothing named is near.
 */
export function inferPlaceName(map: MlMap, at: LatLon): string | undefined {
  const onWater = isOnWater(map, at);
  let best: { name: string; score: number } | undefined;
  for (const src of SOURCES) {
    let features;
    try {
      features = map.querySourceFeatures('openmaptiles', { sourceLayer: src.sourceLayer });
    } catch {
      continue; // style not loaded yet
    }
    const weight = src.weight?.(onWater) ?? 1;
    for (const f of features) {
      const p = f.properties ?? {};
      const reach = src.reach(p, onWater);
      const name = src.name(p);
      if (reach === undefined || !name) continue;
      for (const path of paths(f.geometry)) {
        const distance = distanceToPathNm(at, path);
        const score = (distance / reach) * weight;
        if (distance <= reach && (!best || score < best.score)) best = { name, score };
      }
    }
  }
  return best?.name;
}
