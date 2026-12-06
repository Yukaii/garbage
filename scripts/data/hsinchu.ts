/**
 * Fetcher and normalizer for Hsinchu City's official garbage-truck route portal:
 * https://7966.hccg.gov.tw/ (新竹市環境保護局 — 新竹市清運車便民查詢網)
 *
 * A single POST to `getPointData` returns all stops across East, North and
 * Xiangshan districts with native WGS84 coordinates, exact arrival/departure
 * times, and per-stop garbage/recycling weekdays, under Hsinchu City's Open
 * Government Data Declaration (政府網站資料開放宣告 / OGDL v1.0).
 */

import type { HsinchuTrashCollectionPoint } from '../../src/types';
import { addMinutesHHMM, normalizeHwmsTime } from './hwms';

export const HSINCHU_PORTAL_URL = 'https://7966.hccg.gov.tw/WEB/';
export const HSINCHU_API_URL = 'https://7966.hccg.gov.tw/WEB/_IMP/API/CleanWeb/getPointData';

/** District codes used by 7966.hccg.gov.tw (`cleanPoint.js`). */
export const HSINCHU_DISTRICTS: Record<string, string> = {
  '1': '北區',
  '2': '東區',
  '3': '香山區',
};

export interface HsinchuRawPoint {
  routeId: string;
  routeName: string;
  pointId: string;
  pointName: string;
  address?: string;
  district: string;
  seq: string | number;
  time: string;
  trashDay?: string;
  recycleDay?: string;
  lon: string | number;
  lat: string | number;
  status?: string;
  attr?: string;
}

interface HsinchuApiResponse {
  data?: {
    total?: number;
    cleanPoint?: HsinchuRawPoint[];
  };
}

/**
 * Convert comma-separated weekday digits ("1,2,4,5,6" or "0" for Sunday)
 * into sorted compact ISO weekdays ("12456", "7").
 */
export function parseHsinchuDays(raw: string | undefined): string {
  const digits = new Set<string>();
  for (const token of (raw ?? '').split(/[,\s、]+/)) {
    const trimmed = token.trim();
    if (trimmed === '0' || trimmed === '7') digits.add('7');
    else if (/^[1-6]$/.test(trimmed)) digits.add(trimmed);
  }
  return [...digits].sort().join('');
}

/** Parse "12:46~12:47" (or single "12:46") into HHMM arrival and departure times. */
export function parseHsinchuTimeRange(raw: string | undefined): {
  arrivalTime: string;
  departureTime: string;
} | null {
  const text = (raw ?? '').trim();
  if (!text) return null;
  const [startRaw, endRaw] = text.split(/[~\-～]/);
  const arrivalTime = normalizeHwmsTime(startRaw ?? '');
  if (!arrivalTime) return null;
  const departureTime = (endRaw ? normalizeHwmsTime(endRaw) : null) ?? addMinutesHHMM(arrivalTime, 5);
  return { arrivalTime, departureTime };
}

/**
 * Resolve each route's majority valid district so stops marked `district: "-1"`
 * inherit their route's district cleanly.
 */
function buildRouteDistrictMap(points: HsinchuRawPoint[]): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const point of points) {
    const name = HSINCHU_DISTRICTS[String(point.district ?? '').trim()];
    if (!name || !point.routeId) continue;
    let perRoute = counts.get(point.routeId);
    if (!perRoute) {
      perRoute = new Map();
      counts.set(point.routeId, perRoute);
    }
    perRoute.set(name, (perRoute.get(name) ?? 0) + 1);
  }

  const majority = new Map<string, string>();
  for (const [routeId, distCounts] of counts) {
    let bestName = '';
    let bestCount = -1;
    for (const [name, count] of distCounts) {
      if (count > bestCount) {
        bestName = name;
        bestCount = count;
      }
    }
    if (bestName) majority.set(routeId, bestName);
  }
  return majority;
}

/** Normalize raw `getPointData` rows into the stored `hsinchu-trash-collection-points.json` shape. */
export function normalizeHsinchuPoints(rawPoints: HsinchuRawPoint[]): {
  records: HsinchuTrashCollectionPoint[];
  routeCount: number;
  districtCount: number;
  skippedCount: number;
} {
  const routeDistricts = buildRouteDistrictMap(rawPoints);
  const records: HsinchuTrashCollectionPoint[] = [];
  const routes = new Set<string>();
  const districts = new Set<string>();
  let skippedCount = 0;

  for (const point of rawPoints) {
    const route = (point.routeName ?? '').trim();
    const location = (point.pointName ?? '').trim() || (point.address ?? '').trim();
    const district = HSINCHU_DISTRICTS[String(point.district ?? '').trim()] ?? routeDistricts.get(point.routeId);
    const times = parseHsinchuTimeRange(point.time);
    const lat = Number(point.lat);
    const lng = Number(point.lon);

    if (!route || !location || !district || !times || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      skippedCount++;
      continue;
    }

    const garbageDays = parseHsinchuDays(point.trashDay);
    const recyclingDays = parseHsinchuDays(point.recycleDay);
    // Hsinchu City garbage trucks carry rear food-scrap bins on regular garbage runs
    const foodscrapsDays = garbageDays;

    routes.add(route);
    districts.add(district);

    records.push({
      district,
      routeId: String(point.routeId ?? '').trim(),
      route,
      pointId: String(point.pointId ?? '').trim(),
      seq: Number(point.seq) || 0,
      location,
      arrivalTime: times.arrivalTime,
      departureTime: times.departureTime,
      longitude: String(lng),
      latitude: String(lat),
      ...(garbageDays ? { garbageDays } : {}),
      ...(recyclingDays ? { recyclingDays } : {}),
      ...(foodscrapsDays ? { foodscrapsDays } : {}),
    });
  }

  // Deterministic ordering keeps data-branch diffs minimal across weekly refreshes
  records.sort(
    (a, b) =>
      a.routeId.localeCompare(b.routeId, undefined, { numeric: true }) ||
      a.seq - b.seq ||
      a.pointId.localeCompare(b.pointId, undefined, { numeric: true }),
  );

  return {
    records,
    routeCount: routes.size,
    districtCount: districts.size,
    skippedCount,
  };
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
      if (response.ok) return response;
      lastError = new Error(`${response.status} ${response.statusText} for ${url}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < retries) await Bun.sleep(500 * (attempt + 1));
  }
  throw lastError;
}

/** Fetch all Hsinchu City collection points from 7966.hccg.gov.tw. */
export async function fetchHsinchuStops(): Promise<{
  records: HsinchuTrashCollectionPoint[];
  routeCount: number;
  districtCount: number;
  skippedCount: number;
}> {
  const res = await fetchWithRetry(HSINCHU_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Referer: HSINCHU_PORTAL_URL,
    },
    body: 'address=',
  });
  const json = (await res.json()) as HsinchuApiResponse;
  const rawPoints = json?.data?.cleanPoint;
  if (!Array.isArray(rawPoints)) {
    throw new Error('Hsinchu 7966 getPointData response has no data.cleanPoint array');
  }
  return normalizeHsinchuPoints(rawPoints);
}
