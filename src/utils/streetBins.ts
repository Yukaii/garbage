/**
 * Taipei's pedestrian trash bins, a map layer separate from collection points.
 * Published to /taipei-street-bins.json by scripts/data (see scripts/data/streetBins.ts for the
 * row shape: upstream CSV columns plus `kind`).
 *
 * Also imported by the MCP server (mcp/src/bins.ts), so it has no dependencies: keep it that way
 * (or add them to mcp/), and keep it in the MCP's RELEVANT list and .vercelignore allowlist.
 */

export type StreetBinKind = 'street' | 'venue';

export interface StreetBin {
  /** Position in the file; bins aren't starred or linked, so this only has to be unique per load. */
  id: number;
  kind: StreetBinKind;
  district: string;
  address: string;
  lng: number;
  lat: number;
  /** Venues only: how many bins the venue has ("7處" → 7). */
  count?: number;
  /** Upstream note, e.g. the household-waste fine on street bins. */
  note: string;
}

export const STREET_BINS_URL = '/taipei-street-bins.json';

interface StreetBinRow {
  行政區: string;
  地址: string;
  經度: number | string;
  緯度: number | string;
  備註?: string;
  kind: StreetBinKind;
}

export function parseStreetBins(rows: StreetBinRow[]): StreetBin[] {
  const bins: StreetBin[] = [];
  rows.forEach((row, id) => {
    const lng = Number(row.經度);
    const lat = Number(row.緯度);
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || lng === 0 || lat === 0) return;
    const note = row.備註?.trim() ?? '';
    const count = row.kind === 'venue' ? Number(note.match(/(\d+)\s*處/)?.[1]) : Number.NaN;
    bins.push({
      id,
      kind: row.kind === 'venue' ? 'venue' : 'street',
      district: row.行政區,
      address: row.地址,
      lng,
      lat,
      count: Number.isFinite(count) ? count : undefined,
      note,
    });
  });
  return bins;
}

/** GeoJSON points (typed locally: the MCP server shares this file and has no geojson types). */
export interface StreetBinFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: { id: number; kind: StreetBinKind; count: number | '' };
  }>;
}

export function streetBinsGeoJson(bins: StreetBin[]): StreetBinFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: bins.map(bin => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [bin.lng, bin.lat] },
      properties: { id: bin.id, kind: bin.kind, count: bin.count ?? '' },
    })),
  };
}
