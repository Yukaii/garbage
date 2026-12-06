/**
 * Fetcher and normalizer for Keelung City's official garbage-truck route portal:
 * https://green-cycle.klcg.gov.tw/ (基隆市環境保護局 — 基隆垃圾車來了)
 *
 * The portal's public citizen API (`z92.askeycloudapi.com/api/v1/fms-route/cit/routes`)
 * returns all 7 districts' enabled routes and ordered stops with native GeoJSON
 * WGS84 coordinates, arrival/departure times, and garbage/recycling schedules,
 * under Keelung City's Open Government Data Declaration (政府網站資料開放宣告).
 */

import type { KeelungTrashCollectionPoint } from '../../src/types';
import { addMinutesHHMM, normalizeHwmsTime, parseHwmsWeekdays } from './hwms';
import { parseHsinchuDays } from './hsinchu';

export const KEELUNG_PORTAL_URL = 'https://green-cycle.klcg.gov.tw/';
export const KEELUNG_API_URL = 'https://z92.askeycloudapi.com/api/v1/fms-route/cit/routes';

const KEELUNG_PAGE_SIZE = 100;

/** Taiwan 3-digit postal codes returned in Keelung's `area` field. */
export const KEELUNG_DISTRICTS: Record<number, string> = {
  200: '仁愛區',
  201: '信義區',
  202: '中正區',
  203: '中山區',
  204: '安樂區',
  205: '暖暖區',
  206: '七堵區',
};

export interface KeelungRawStop {
  stopId?: string;
  sequence?: number;
  stopType?: string;
  estimatedArrivalTime?: string;
  estimatedDepartureTime?: string;
  stopName?: string;
  location?: {
    type?: string;
    coordinates?: [number, number]; // [lng, lat]
  };
}

export interface KeelungRawRoute {
  _id: string;
  routeName: string;
  area?: number | string;
  dutyDay?: string;
  recycleDay?: string;
  recycleTime?: string;
  estimatedTime?: string[];
  state?: string;
  stopList?: KeelungRawStop[];
}

interface KeelungRoutesResponse {
  code?: number;
  data?: KeelungRawRoute[];
}

/** Resolve the district name from postal code `area`, falling back to `routeName`. */
export function resolveKeelungDistrict(area: number | string | undefined, routeName: string): string {
  const code = Number(area);
  if (Number.isInteger(code) && KEELUNG_DISTRICTS[code]) {
    return KEELUNG_DISTRICTS[code]!;
  }
  for (const name of Object.values(KEELUNG_DISTRICTS)) {
    if (routeName.includes(name)) return name;
  }
  return '';
}

/**
 * Parse Keelung's recycling weekdays.
 *
 * About half of routes leave `recycleDay` blank and store the rule in `recycleTime`,
 * including district-split rules ("信義區 星期一、五、六；中正區 星期一、四、五")
 * and afternoon/evening splits ("星期二、四、六 (下午)；星期一、五 (晚上)").
 */
export function parseKeelungRecyclingDays(
  recycleDay: string | undefined,
  recycleTime: string | undefined,
  district: string,
  firstArrivalHHMM: string,
): string {
  const fromDigits = parseHsinchuDays(recycleDay);
  if (fromDigits) return fromDigits;

  const text = (recycleTime ?? '').trim();
  if (!text) return '';

  const clauses = text.split(/[；;]/).map(s => s.trim()).filter(Boolean);
  if (clauses.length > 1) {
    // 1. District-specific clause (e.g. "信義區 星期一、五、六；中正區 星期一、四、五")
    if (district) {
      const byDistrict = clauses.find(c => c.includes(district));
      if (byDistrict) return parseHwmsWeekdays(byDistrict);
    }
    // 2. Afternoon vs. evening clause (e.g. "星期二、四、六 (下午)；星期一、五 (晚上)")
    const startHour = Number.parseInt(firstArrivalHHMM.slice(0, 2), 10);
    if (Number.isFinite(startHour)) {
      const period = startHour < 17 ? '下午' : '晚上';
      const byPeriod = clauses.find(c => c.includes(period));
      if (byPeriod) return parseHwmsWeekdays(byPeriod);
    }
  }

  return parseHwmsWeekdays(text);
}

/** Normalize raw Keelung route objects into the stored `keelung-trash-collection-points.json` shape. */
export function normalizeKeelungRoutes(rawRoutes: KeelungRawRoute[]): {
  records: KeelungTrashCollectionPoint[];
  routeCount: number;
  districtCount: number;
  skippedCount: number;
} {
  const records: KeelungTrashCollectionPoint[] = [];
  const routes = new Set<string>();
  const districts = new Set<string>();
  let skippedCount = 0;

  for (const rt of rawRoutes) {
    if (rt.state && rt.state !== 'enabled') continue;

    const routeName = (rt.routeName ?? '').trim();
    const district = resolveKeelungDistrict(rt.area, routeName);
    const stops = Array.isArray(rt.stopList) ? rt.stopList : [];
    if (!routeName || !district || stops.length === 0) {
      skippedCount += stops.length || 1;
      continue;
    }

    const firstStart =
      normalizeHwmsTime(rt.estimatedTime?.[0] ?? '') ??
      normalizeHwmsTime(stops[0]?.estimatedArrivalTime ?? '') ??
      '';
    const garbageDays = parseHsinchuDays(rt.dutyDay);
    const recyclingDays = parseKeelungRecyclingDays(rt.recycleDay, rt.recycleTime, district, firstStart);
    // Keelung garbage trucks collect food scraps on regular garbage runs
    const foodscrapsDays = garbageDays;

    for (const stop of stops) {
      const location = (stop.stopName ?? '').trim();
      const arrivalTime = normalizeHwmsTime(stop.estimatedArrivalTime ?? '');
      const coords = stop.location?.coordinates;
      const lng = Number(coords?.[0]);
      const lat = Number(coords?.[1]);

      if (!location || !arrivalTime || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        skippedCount++;
        continue;
      }

      const departureTime =
        normalizeHwmsTime(stop.estimatedDepartureTime ?? '') ?? addMinutesHHMM(arrivalTime, 5);

      routes.add(routeName);
      districts.add(district);

      records.push({
        district,
        routeId: String(rt._id ?? '').trim(),
        route: routeName,
        stopId: String(stop.stopId ?? '').trim(),
        seq: Number(stop.sequence) || 0,
        location,
        arrivalTime,
        departureTime,
        longitude: String(lng),
        latitude: String(lat),
        ...(garbageDays ? { garbageDays } : {}),
        ...(recyclingDays ? { recyclingDays } : {}),
        ...(foodscrapsDays ? { foodscrapsDays } : {}),
      });
    }
  }

  // Deterministic ordering keeps data-branch diffs minimal across weekly refreshes
  records.sort(
    (a, b) =>
      a.district.localeCompare(b.district, 'zh-TW') ||
      a.route.localeCompare(b.route, 'zh-TW', { numeric: true }) ||
      a.seq - b.seq,
  );

  return {
    records,
    routeCount: routes.size,
    districtCount: districts.size,
    skippedCount,
  };
}

async function fetchWithRetry(url: string, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (response.ok) return response;
      lastError = new Error(`${response.status} ${response.statusText} for ${url}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < retries) await Bun.sleep(500 * (attempt + 1));
  }
  throw lastError;
}

/** Fetch all Keelung City routes and stops from the public citizen API. */
export async function fetchKeelungStops(): Promise<{
  records: KeelungTrashCollectionPoint[];
  routeCount: number;
  districtCount: number;
  skippedCount: number;
}> {
  const allRoutes: KeelungRawRoute[] = [];
  for (let page = 1; ; page++) {
    const res = await fetchWithRetry(`${KEELUNG_API_URL}?pageNum=${page}&pageSize=${KEELUNG_PAGE_SIZE}`);
    const json = (await res.json()) as KeelungRoutesResponse;
    if (json.code !== 200 || !Array.isArray(json.data)) {
      throw new Error(`Keelung routes API failed on page ${page} (code=${json.code})`);
    }
    allRoutes.push(...json.data);
    if (json.data.length < KEELUNG_PAGE_SIZE) break;
    if (page >= 50) throw new Error('Keelung routes pagination did not terminate');
  }

  return normalizeKeelungRoutes(allRoutes);
}
