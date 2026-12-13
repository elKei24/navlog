// Against the live OpenAIP service, with the key in OPENAIP_TOKEN (the environment or a .env file at the
// root, see vite.config.ts). Skipped without it. This is what guards the undocumented part of the
// overlay: the layer and property names the style reads from the tiles.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { describe, expect, it } from 'vitest';
import { AERO_LAYERS, checkAeroKey, tileUrl } from './aeroLayers';

const token = process.env.OPENAIP_TOKEN ?? '';
// A browser sends an Origin header with a cross-origin request, and OpenAIP checks the key on those only.
const browserFetch: typeof fetch = (url, init) =>
  fetch(url, { ...init, headers: { Origin: 'https://elkei24.github.io' } });

describe.skipIf(!token)('the live OpenAIP tiles', () => {
  it('accept the key and turn down a wrong or missing one', async () => {
    expect(await checkAeroKey(token, browserFetch)).toBe('ok');
    expect(await checkAeroKey('not-a-key', browserFetch)).toBe('rejected');
    expect(await checkAeroKey('', browserFetch)).toBe('rejected');
  });

  it('still carry the layers and properties the overlay reads', async () => {
    // Zoom 8 over Munich: airspaces of every colour, airports with and without ICAO codes, navaids
    // and reporting points.
    const res = await browserFetch(tileUrl(token).replace('{z}/{x}/{y}', '8/136/88'));
    expect(res.status).toBe(200);
    const tile = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
    const properties = (layer: string) => {
      const l = tile.layers[layer];
      expect(l, `source-layer ${layer}`).toBeDefined();
      const keys = new Set<string>();
      for (let i = 0; i < l!.length; i++)
        for (const k of Object.keys(l!.feature(i).properties)) keys.add(k);
      return [...keys];
    };
    const sourceLayers = AERO_LAYERS.flatMap((l) =>
      'source-layer' in l ? [l['source-layer']] : [],
    );
    for (const layer of new Set(sourceLayers)) expect(Object.keys(tile.layers)).toContain(layer);
    expect(properties('airspaces')).toEqual(
      expect.arrayContaining([
        'source_id',
        'feature_type',
        'type',
        'name',
        'name_label',
        'icao_class',
        'lower_limit_value',
        'lower_limit_unit',
      ]),
    );
    expect(properties('airports')).toEqual(
      expect.arrayContaining([
        'source_id',
        'feature_type',
        'type',
        'name',
        'name_label_full',
        'icao_code',
      ]),
    );
    expect(properties('navaids')).toEqual(
      expect.arrayContaining([
        'source_id',
        'feature_type',
        'identifier',
        'name',
        'name_label_full',
      ]),
    );
    expect(properties('reporting_points')).toEqual(
      expect.arrayContaining(['source_id', 'feature_type', 'name']),
    );
    // The values the colours and filters switch on.
    const airspaces = tile.layers.airspaces!;
    const types = new Set<unknown>();
    for (let i = 0; i < airspaces.length; i++) types.add(airspaces.feature(i).properties.type);
    expect([...types]).toEqual(expect.arrayContaining(['ctr', 'tma', 'restricted', 'rmz', 'fir']));
    const some = airspaces.feature(0).properties;
    expect(some.feature_type).toBe('airspace');
    expect(typeof some.lower_limit_value).toBe('number');
    expect(['FT', 'FL', 'M']).toContain(some.lower_limit_unit);
  });
});
