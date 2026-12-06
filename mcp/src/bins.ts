import { parseStreetBins, STREET_BINS_URL, type StreetBin } from '../../src/utils/streetBins';
import { circleIntersectsBounds, haversineMeters } from './query';

const DATA_BASE_URL = process.env.DATA_BASE_URL ?? 'https://garbage.yukai.dev';
const SITE = 'https://garbage.yukai.dev';
const CACHE_TTL_MS = 60 * 60 * 1000;

/** Taipei City's land area, generously: bins are only published for Taipei so far. */
export const BIN_COVERAGE = { north: 25.22, south: 24.95, east: 121.67, west: 121.45 };

let cache: { expires: number; bins: Promise<StreetBin[]> } | undefined;

/** The published bin file (refreshed weekly), cached for an hour per warm instance. */
export function loadStreetBins(fetchImpl: typeof fetch = fetch): Promise<StreetBin[]> {
  if (cache && cache.expires > Date.now()) return cache.bins;
  const bins = fetchImpl(`${DATA_BASE_URL}${STREET_BINS_URL}`, {
    signal: AbortSignal.timeout(15_000),
  }).then(async res => {
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${STREET_BINS_URL}`);
    const rows = await res.json();
    if (!Array.isArray(rows)) throw new Error(`${STREET_BINS_URL} is not an array`);
    return parseStreetBins(rows);
  });
  const entry = { expires: Date.now() + CACHE_TTL_MS, bins };
  cache = entry;
  bins.catch(() => {
    if (cache === entry) cache = undefined;
  });
  return bins;
}

export function resetBinCacheForTests(): void {
  cache = undefined;
}

export function inBinCoverage(lat: number, lng: number, radiusMeters = 0): boolean {
  return circleIntersectsBounds(lat, lng, radiusMeters, BIN_COVERAGE);
}

export interface StreetBinDto {
  kind: 'street' | 'venue';
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  /** Venues only: how many bins the venue has. */
  binCount?: number;
  /** The interactive map centred on the bin, with the bin layer on. */
  mapUrl: string;
}

export function findNearbyBins(bins: StreetBin[], lat: number, lng: number, radiusMeters: number, limit: number, kind?: 'street' | 'venue'): StreetBinDto[] {
  return bins
    .filter(bin => !kind || bin.kind === kind)
    .map(bin => ({ bin, d: haversineMeters(lat, lng, bin.lat, bin.lng) }))
    .filter(({ d }) => d <= radiusMeters)
    .sort((a, b) => a.d - b.d)
    .slice(0, limit)
    .map(({ bin, d }) => ({
      kind: bin.kind,
      district: bin.district,
      address: bin.address,
      latitude: bin.lat,
      longitude: bin.lng,
      distanceMeters: Math.round(d),
      ...(bin.count === undefined ? {} : { binCount: bin.count }),
      mapUrl: `${SITE}/?lat=${bin.lat.toFixed(6)}&lng=${bin.lng.toFixed(6)}&zoom=18&bins=1`,
    }));
}
