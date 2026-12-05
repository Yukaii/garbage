/**
 * Live garbage-truck positions from the cities' open-data GPS feeds (政府資料開放授權條款 v1).
 *
 * Shared by the proxy (mcp/live.ts, which fetches and caches the upstream feeds) and the web app
 * (which joins trucks to stops), so the join key is defined in exactly one place:
 * - New Taipei: the feed's `lineid` is the schedule's `lineid`.
 * - Taichung: the feed's `car` is the truck's plate, which is the schedule's `route`.
 *
 * Kaohsiung publishes a feed too (openapi.kcg.gov.tw) but it only answers Taiwan IPs, so it
 * waits for a proxy hosted in Taiwan. Taipei, Changhua and Yunlin publish none.
 */

export const LIVE_CITIES = ['new-taipei', 'taichung'] as const;
export type LiveCity = (typeof LIVE_CITIES)[number];

export function isLiveCity(city: string): city is LiveCity {
  return (LIVE_CITIES as readonly string[]).includes(city);
}

export interface LiveTruck {
  /** Licence plate as published, e.g. "KEV-8227". */
  car: string;
  /** Join key against `UnifiedTrashCollectionPoint.vehicleKey`. */
  key: string;
  lng: number;
  lat: number;
  /** When the truck reported this position, ISO 8601 in Taiwan time (+08:00). */
  time: string;
  /** Address the city's system resolved the position to, when it gives one. */
  location?: string;
}

export interface LiveFeed {
  city: LiveCity;
  /** When the proxy fetched the upstream feed (ISO 8601). */
  fetchedAt: string;
  trucks: LiveTruck[];
}

/** Positions older than this are dropped: the truck is parked or its GPS has gone quiet. */
export const MAX_POSITION_AGE_MS = 10 * 60_000;

interface FeedSource {
  /** Upstream JSON endpoint. */
  url: string;
  /** data.gov.tw listing, for attribution. */
  dataset: string;
  parse: (body: unknown, now: number) => LiveTruck[];
}

/** Plates are written with and without the dash ("KED-1385", "KED1385"); compare without it. */
export function normalizePlate(plate: string): string {
  return plate.replace(/[\s-]/g, '').toUpperCase();
}

const pad = (value: string) => value.padStart(2, '0');

/** "2026/12/05 20:58:01" (New Taipei) or "20261205T205439" (Taichung) → ISO with +08:00. */
export function parseTaipeiTimestamp(value: string): string | null {
  const match =
    /^(\d{4})\/(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2}):(\d{2})$/.exec(value.trim()) ??
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}:${s}+08:00`;
}

const inTaiwan = (lng: number, lat: number) => lng > 118 && lng < 123 && lat > 21.5 && lat < 26.5;

function isFresh(time: string, now: number): boolean {
  const age = now - Date.parse(time);
  // A few minutes into the future tolerates clock skew between the truck and us
  return age < MAX_POSITION_AGE_MS && age > -5 * 60_000;
}

function rows(body: unknown): Record<string, unknown>[] {
  if (!Array.isArray(body)) throw new Error('Live feed is not an array');
  return body.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null);
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** Keep each truck's latest fresh, plausible position. */
function collect(candidates: Array<LiveTruck | null>, now: number): LiveTruck[] {
  const byCar = new Map<string, LiveTruck>();
  for (const truck of candidates) {
    if (!truck?.key || !inTaiwan(truck.lng, truck.lat) || !isFresh(truck.time, now)) continue;
    const seen = byCar.get(truck.car);
    if (!seen || Date.parse(truck.time) > Date.parse(seen.time)) byCar.set(truck.car, truck);
  }
  return [...byCar.values()];
}

function truck(car: string, key: string, lng: string, lat: string, time: string, location: string): LiveTruck | null {
  const iso = parseTaipeiTimestamp(time);
  if (!car || !iso) return null;
  return { car, key, lng: Number(lng), lat: Number(lat), time: iso, ...(location ? { location } : {}) };
}

/** data.gov.tw 122972 新北市垃圾清運車輛所在位置: {lineid, car, time, location, longitude, latitude, …}. */
export function parseNewTaipei(body: unknown, now: number): LiveTruck[] {
  return collect(
    rows(body).map(row =>
      truck(text(row.car), text(row.lineid), text(row.longitude), text(row.latitude), text(row.time), text(row.location)),
    ),
    now,
  );
}

/** data.gov.tw 83558 臺中市垃圾清運及資源回收車動態資訊: {lineid, car, time, location, X, Y, …}. */
export function parseTaichung(body: unknown, now: number): LiveTruck[] {
  return collect(
    rows(body).map(row => {
      const car = text(row.car);
      return truck(car, normalizePlate(car), text(row.X), text(row.Y), text(row.time), text(row.location));
    }),
    now,
  );
}

export const LIVE_SOURCES: Record<LiveCity, FeedSource> = {
  'new-taipei': {
    url: 'https://data.ntpc.gov.tw/api/datasets/28ab4122-60e1-4065-98e5-abccb69aaca6/json?page=0&size=5000',
    dataset: 'https://data.gov.tw/dataset/122972',
    parse: parseNewTaipei,
  },
  taichung: {
    url: 'https://newdatacenter.taichung.gov.tw/api/v1/no-auth/resource.download?rid=c923ad20-2ec6-43b9-b3ab-54527e99f7bc',
    dataset: 'https://data.gov.tw/dataset/83558',
    parse: parseTaichung,
  },
};

/** Fetch and parse one city's upstream feed. Throws on network, HTTP or shape errors. */
export async function fetchLiveFeed(city: LiveCity, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<LiveFeed> {
  const source = LIVE_SOURCES[city];
  const response = await fetchImpl(source.url, {
    // New Taipei's firewall rejects requests that carry a foreign Origin; send none
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${city} feed returned HTTP ${response.status}`);
  const raw = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    // The firewall answers 200 with an HTML "Request Rejected" page
    throw new Error(`${city} feed did not return JSON: ${raw.slice(0, 80)}`);
  }
  return { city, fetchedAt: new Date(now).toISOString(), trucks: source.parse(body, now) };
}
