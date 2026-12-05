/**
 * Fetcher and normalizer for Taoyuan City's official garbage-truck route portal:
 * https://route.tyoem.gov.tw/ (桃園市政府環境管理處 — 垃圾清運路線即時查詢系統)
 *
 * The portal publishes schedules for all 13 districts with WGS84 coordinates,
 * village names, per-stop weekday rules and truck licence plates, under Taiwan's
 * Open Government Data Declaration (政府網站資料開放宣告).
 */

import type { TaoyuanTrashCollectionPoint } from '../../src/types';
import { addMinutesHHMM, disambiguateRouteName, normalizeHwmsTime } from './hwms';

export const TAOYUAN_PORTAL_URL = 'https://route.tyoem.gov.tw/';
export const TAOYUAN_AGENT_URL = 'https://route.tyoem.gov.tw/web/dataManagerAgentWeb.jsp';

/** Taoyuan's citywide 5-day collection schedule (Mon/Tue/Thu/Fri/Sat; Wed & Sun off). */
const TAOYUAN_DEFAULT_DAYS = '12456';

const WEEKDAY_MAP: Record<string, string> = {
  一: '1',
  二: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  日: '7',
};

export interface TaoyuanDistrictOption {
  gid: string;
  name: string;
}

export const TAOYUAN_DISTRICTS: readonly TaoyuanDistrictOption[] = [
  { gid: 'lagi2-001', name: '蘆竹區' },
  { gid: 'lagi2-002', name: '八德區' },
  { gid: 'lagi2-003', name: '桃園區' },
  { gid: 'lagi2-004', name: '中壢區' },
  { gid: 'lagi2-005', name: '平鎮區' },
  { gid: 'lagi2-006', name: '楊梅區' },
  { gid: 'lagi2-007', name: '大溪區' },
  { gid: 'lagi2-008', name: '大園區' },
  { gid: 'lagi2-009', name: '觀音區' },
  { gid: 'lagi2-010', name: '新屋區' },
  { gid: 'lagi2-011', name: '龜山區' },
  { gid: 'lagi2-012', name: '龍潭區' },
  { gid: 'lagi2-013', name: '復興區' },
];

export interface TaoyuanRawRoute {
  gid: string;
  district: string;
  routing_id: string;
  routing_name: string;
  run_type?: string;
  car1?: string;
  ver?: number;
  seq?: number;
}

export interface TaoyuanRawStop {
  gid?: string;
  poi_id: number;
  seq: number;
  poi_name: string;
  arrive_time?: string;
  show_arrive_time?: string;
  show_memo_time?: string;
  show_recycle_arrive_time?: string;
  show_recycle_memo_time?: string;
  show_memo?: string;
  memo?: string;
  lat: number | string;
  lng: number | string;
}

interface AgentResponse<T> {
  errCode?: string;
  msg?: string;
  result?: T[];
}

export function extractTaoyuanSession(html: string): {
  randomForm: string;
  districts: TaoyuanDistrictOption[];
} {
  const randomForm = html.match(/id=["']random_form["'][^>]*value=["']([^"']*)["']/i)?.[1] ?? '';
  const selectHtml = html.match(/id=["']realtime-gid["'][^>]*>([\s\S]*?)<\/select>/i)?.[1] ?? '';
  const parsed: TaoyuanDistrictOption[] = [];
  for (const m of selectHtml.matchAll(/<option[^>]*value=["']([^"']*)["'][^>]*>([^<]*)<\/option>/gi)) {
    const gid = m[1]!.trim();
    const name = m[2]!.trim();
    if (gid && name) parsed.push({ gid, name });
  }
  return {
    randomForm,
    districts: parsed.length > 0 ? parsed : [...TAOYUAN_DISTRICTS],
  };
}

/**
 * Parse timetable day descriptions like "星期二,五,六：17:05" or multi-line
 * "星期一：18:00\n星期四：18:05" into compact ISO weekdays ("12456").
 */
export function parseTaoyuanDayText(raw: string | undefined): {
  kind: 'empty' | 'generic' | 'explicit';
  days: string;
} {
  const text = (raw ?? '').trim();
  if (!text) return { kind: 'empty', days: '' };
  if (text.includes('班表時間')) return { kind: 'generic', days: '' };

  const digits = new Set<string>();
  for (const match of text.matchAll(/星期([一二三四五六日,、]+)/g)) {
    for (const char of match[1]!) {
      const mapped = WEEKDAY_MAP[char];
      if (mapped) digits.add(mapped);
    }
  }
  if (digits.size === 0) return { kind: 'empty', days: '' };
  return { kind: 'explicit', days: [...digits].sort().join('') };
}

/**
 * Decode Taoyuan's 7-character `run_type` string (indexed by JS `Date.getDay()`,
 * 0=Sun .. 6=Sat) into ISO weekdays where the recycling truck runs (`'2'`).
 */
export function parseRunTypeRecycling(runType: string | undefined): string {
  if (!runType || runType.length < 7) return '';
  const digits: string[] = [];
  for (let day = 1; day <= 6; day++) {
    if (runType[day] === '2') digits.push(String(day));
  }
  if (runType[0] === '2') digits.push('7');
  return digits.join('');
}

function unionCompactDays(...parts: string[]): string {
  const digits = new Set<string>();
  for (const part of parts) {
    for (const ch of part) {
      if (ch >= '1' && ch <= '7') digits.add(ch);
    }
  }
  return [...digits].sort().join('');
}

/** Extract a clean village name (XX里) from `show_memo`, dropping operational notes. */
export function extractTaoyuanVillage(showMemo: string | undefined): string {
  const text = (showMemo ?? '').trim();
  if (!text) return '';
  const match = text.match(/([\u4e00-\u9fff]{2,5}里)/);
  return match ? match[1]! : '';
}

/** Convert one raw stop from `lagifQueryTimeTableDetailByRoute` into the stored record shape. */
export function normalizeTaoyuanStop(
  route: TaoyuanRawRoute,
  stop: TaoyuanRawStop,
): TaoyuanTrashCollectionPoint | null {
  const location = (stop.poi_name ?? '').trim();
  if (!location) return null;

  const arrivalTime = normalizeHwmsTime(stop.arrive_time ?? '');
  if (!arrivalTime) return null;

  const lat = Number(stop.lat);
  const lng = Number(stop.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const garbagePrimary = parseTaoyuanDayText(stop.show_arrive_time);
  const garbageMemo = parseTaoyuanDayText(stop.show_memo_time);
  let garbageDays = unionCompactDays(garbagePrimary.days, garbageMemo.days);
  if (!garbageDays && (garbagePrimary.kind === 'generic' || garbageMemo.kind === 'generic')) {
    garbageDays = TAOYUAN_DEFAULT_DAYS;
  }

  const recyclePrimary = parseTaoyuanDayText(stop.show_recycle_arrive_time);
  const recycleMemo = parseTaoyuanDayText(stop.show_recycle_memo_time);
  let recyclingDays = unionCompactDays(recyclePrimary.days, recycleMemo.days);
  if (!recyclingDays && (recyclePrimary.kind === 'generic' || recycleMemo.kind === 'generic')) {
    recyclingDays = parseRunTypeRecycling(route.run_type);
  }

  // Taoyuan garbage trucks carry rear food-scrap bins on all garbage runs
  const foodscrapsDays = garbageDays;
  const car = (route.car1 ?? '').trim();

  return {
    district: route.district,
    village: extractTaoyuanVillage(stop.show_memo),
    routingId: route.routing_id,
    route: disambiguateRouteName(route.district, route.routing_name),
    ...(car ? { car } : {}),
    poiId: Number(stop.poi_id),
    seq: Number(stop.seq) || 0,
    location,
    arrivalTime,
    departureTime: addMinutesHHMM(arrivalTime, 5),
    longitude: String(lng),
    latitude: String(lat),
    ...(garbageDays ? { garbageDays } : {}),
    ...(recyclingDays ? { recyclingDays } : {}),
    ...(foodscrapsDays ? { foodscrapsDays } : {}),
  };
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
      if (response.ok) return response;
      lastError = new Error(`${response.status} ${response.statusText} for ${url}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < retries) await Bun.sleep(500 * (attempt + 1));
  }
  throw lastError;
}

function collectCookies(response: Response): string {
  const incoming = response.headers.getSetCookie?.() ?? [];
  return incoming.map(c => c.split(';')[0]!.trim()).filter(Boolean).join('; ');
}

async function postAgent<T>(
  params: Record<string, string>,
  cookie: string,
): Promise<T[]> {
  const res = await fetchWithRetry(TAOYUAN_AGENT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      ...(cookie ? { Cookie: cookie } : {}),
      Referer: TAOYUAN_PORTAL_URL,
    },
    body: new URLSearchParams(params),
  });
  const json = (await res.json()) as AgentResponse<T>;
  if (json.errCode !== '0000') {
    throw new Error(`Taoyuan agent ${params.dcfid} failed (${json.errCode}): ${json.msg ?? 'unknown error'}`);
  }
  return Array.isArray(json.result) ? json.result : [];
}

/** Fetch all Taoyuan routes and stops across all 13 districts from route.tyoem.gov.tw. */
export async function fetchTaoyuanStops(): Promise<{
  records: TaoyuanTrashCollectionPoint[];
  routeCount: number;
  districtCount: number;
  skippedCount: number;
}> {
  const initRes = await fetchWithRetry(TAOYUAN_PORTAL_URL);
  const cookie = collectCookies(initRes);
  const html = await initRes.text();
  const { randomForm, districts } = extractTaoyuanSession(html);
  if (!randomForm) throw new Error('Could not find random_form token on route.tyoem.gov.tw');

  const routes: TaoyuanRawRoute[] = [];
  for (const { gid, name } of districts) {
    const list = await postAgent<Omit<TaoyuanRawRoute, 'gid' | 'district'>>(
      { dcfid: 'lagifQueryRouteByTown', gid, random_form: randomForm },
      cookie,
    );
    for (const rt of list) {
      routes.push({ ...rt, gid, district: name });
    }
  }

  const records: TaoyuanTrashCollectionPoint[] = [];
  let skippedCount = 0;
  const CONCURRENCY = 8;

  for (let i = 0; i < routes.length; i += CONCURRENCY) {
    const batch = routes.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async route => {
        let stops = await postAgent<TaoyuanRawStop>(
          {
            dcfid: 'lagifQueryTimeTableDetailByRoute',
            routing_id: route.routing_id,
            car_type: 'lagi',
            random_form: randomForm,
          },
          cookie,
        );
        // Dedicated recycling-only routes (e.g. Bade community routes) return 0 rows under car_type=lagi
        if (stops.length === 0) {
          stops = await postAgent<TaoyuanRawStop>(
            {
              dcfid: 'lagifQueryTimeTableDetailByRoute',
              routing_id: route.routing_id,
              car_type: 'recycle',
              random_form: randomForm,
            },
            cookie,
          );
        }
        return { route, stops };
      }),
    );

    for (const { route, stops } of batchResults) {
      for (const stop of stops) {
        const normalized = normalizeTaoyuanStop(route, stop);
        if (normalized) records.push(normalized);
        else skippedCount++;
      }
    }
  }

  return {
    records,
    routeCount: routes.length,
    districtCount: districts.length,
    skippedCount,
  };
}
