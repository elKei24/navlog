// Names a waypoint after the nearest named feature in the vector tiles the map has loaded.

import type { Map as MlMap } from 'maplibre-gl';
import { distanceNm, type LatLon } from '../nav/geo';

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

const SOURCES: {
  sourceLayer: string;
  reach: (p: Props) => number | undefined;
  name: (p: Props) => string | undefined;
}[] = [
  { sourceLayer: 'aerodrome_label', reach: () => 2, name: (p) => str(p.icao) ?? localName(p) },
  { sourceLayer: 'place', reach: (p) => PLACE_REACH[String(p.class)], name: localName },
  { sourceLayer: 'water_name', reach: () => 1.5, name: localName },
  { sourceLayer: 'mountain_peak', reach: () => 0.7, name: localName },
];

/**
 * The name of the nearest aerodrome, settlement, lake or peak around `at`, weighted so that a
 * town reaches further than a hamlet. Only features of the tiles currently loaded are known,
 * so the result depends on the zoom; undefined when nothing named is near.
 */
export function inferPlaceName(map: MlMap, at: LatLon): string | undefined {
  let best: { name: string; score: number } | undefined;
  for (const src of SOURCES) {
    let features;
    try {
      features = map.querySourceFeatures('openmaptiles', { sourceLayer: src.sourceLayer });
    } catch {
      continue; // style not loaded yet
    }
    for (const f of features) {
      const p = (f.properties ?? {}) as Props;
      const reach = src.reach(p);
      const name = src.name(p);
      if (reach === undefined || !name) continue;
      const points =
        f.geometry.type === 'Point'
          ? [f.geometry.coordinates]
          : f.geometry.type === 'MultiPoint'
            ? f.geometry.coordinates
            : [];
      for (const [lon, lat] of points) {
        const score = distanceNm(at, { lat: lat!, lon: lon! }) / reach;
        if (score <= 1 && (!best || score < best.score)) best = { name, score };
      }
    }
  }
  return best?.name;
}
