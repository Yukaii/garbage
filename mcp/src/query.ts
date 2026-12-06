import type { UnifiedTrashCollectionPoint } from '../../src/types';
import { taipeiIsoWeekday } from '../../src/utils/taipeiTime';

export interface PointDto {
  id: string;
  city: string;
  district: string;
  village: string;
  location: string;
  route: string;
  /** The truck's key in the live GPS feed (New Taipei, Taichung): matches `key` from get_live_trucks. */
  vehicleKey?: string;
  arrivalTime: string;
  departureTime: string;
  latitude: number;
  longitude: number;
  distanceMeters?: number;
  /** Weekdays served per collection type, ISO (Mon=1 .. Sun=7). Absent when the city publishes no weekly schedule. */
  schedule?: Record<string, number[]>;
  /** Whether any collection type is served today in Asia/Taipei; absent when no schedule is published. */
  servesToday?: boolean;
}

export interface RouteStopDto {
  id: string;
  district?: string;
  village: string;
  location: string;
  arrivalTime: string;
  departureTime: string;
  latitude: number;
  longitude: number;
  schedule?: Record<string, number[]>;
  servesToday?: boolean;
}

export interface RouteScheduleWindow {
  point: PointDto;
  totalStops: number;
  offset: number;
  hasMore: boolean;
  routeStops: RouteStopDto[];
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** Half-width in degrees of a bounding box enclosing a circle of radiusM at lat. */
function degreeSpan(lat: number, radiusM: number): { dLat: number; dLng: number } {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng = dLat / Math.max(Math.cos(toRad(lat)), 0.01);
  return { dLat, dLng };
}

/** Whether the bounding box of a circle overlaps a city's bounds (cheap pre-filter before loading data). */
export function circleIntersectsBounds(lat: number, lng: number, radiusM: number, b: Bounds): boolean {
  const { dLat, dLng } = degreeSpan(lat, radiusM);
  return lat + dLat >= b.south && lat - dLat <= b.north && lng + dLng >= b.west && lng - dLng <= b.east;
}

/** "0930" / "930" / "09:30" -> "09:30"; anything unparseable is returned unchanged. */
export function formatTime(raw: string): string {
  const digits = raw.replace(':', '').padStart(4, '0');
  return /^\d{4}$/.test(digits) ? `${digits.slice(0, 2)}:${digits.slice(2)}` : raw;
}

function timeKey(raw: string): number {
  const digits = raw.replace(':', '');
  return /^\d{1,4}$/.test(digits) ? Number(digits) : Number.MAX_SAFE_INTEGER;
}

/** Normalize Traditional Chinese 臺/台 variants and case for search matching. */
export function normalizeSearchText(text: string): string {
  return text.toLowerCase().replaceAll('臺', '台');
}

export { taipeiIsoWeekday };

function cleanSchedule(raw: UnifiedTrashCollectionPoint['schedule']): Record<string, number[]> | undefined {
  if (!raw) return undefined;
  const entries = Object.entries(raw).filter((entry): entry is [string, number[]] => Array.isArray(entry[1]) && entry[1].length > 0);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function toDto(p: UnifiedTrashCollectionPoint, distanceMeters?: number, now?: Date): PointDto {
  const schedule = cleanSchedule(p.schedule);
  const today = taipeiIsoWeekday(now);
  return {
    id: p.id,
    city: p.city,
    district: p.district,
    village: p.village,
    location: p.location,
    route: p.route,
    ...(p.vehicleKey ? { vehicleKey: p.vehicleKey } : {}),
    arrivalTime: formatTime(p.arrivalTime),
    departureTime: formatTime(p.departureTime),
    latitude: Number(p.latitude),
    longitude: Number(p.longitude),
    ...(distanceMeters === undefined ? {} : { distanceMeters: Math.round(distanceMeters) }),
    ...(schedule ? { schedule, servesToday: Object.values(schedule).some(days => days.includes(today)) } : {}),
  };
}

function toRouteStopDto(p: UnifiedTrashCollectionPoint, baseDistrict: string, now?: Date): RouteStopDto {
  const schedule = cleanSchedule(p.schedule);
  const today = taipeiIsoWeekday(now);
  return {
    id: p.id,
    ...(p.district !== baseDistrict ? { district: p.district } : {}),
    village: p.village,
    location: p.location,
    arrivalTime: formatTime(p.arrivalTime),
    departureTime: formatTime(p.departureTime),
    latitude: Number(p.latitude),
    longitude: Number(p.longitude),
    ...(schedule ? { schedule, servesToday: Object.values(schedule).some(days => days.includes(today)) } : {}),
  };
}

export function findNearby(
  points: UnifiedTrashCollectionPoint[],
  lat: number,
  lng: number,
  radiusM: number,
  limit: number,
): PointDto[] {
  const { dLat, dLng } = degreeSpan(lat, radiusM);
  const minLat = lat - dLat;
  const maxLat = lat + dLat;
  const minLng = lng - dLng;
  const maxLng = lng + dLng;

  const hits: Array<{ p: UnifiedTrashCollectionPoint; d: number }> = [];
  for (const p of points) {
    const plat = Number(p.latitude);
    const plng = Number(p.longitude);
    if (!Number.isFinite(plat) || !Number.isFinite(plng)) continue;
    if (plat < minLat || plat > maxLat || plng < minLng || plng > maxLng) continue;
    const d = haversineMeters(lat, lng, plat, plng);
    if (d <= radiusM) hits.push({ p, d });
  }
  hits.sort((a, b) => a.d - b.d || timeKey(a.p.arrivalTime) - timeKey(b.p.arrivalTime));
  return hits.slice(0, limit).map(({ p, d }) => toDto(p, d));
}

export function searchPoints(points: UnifiedTrashCollectionPoint[], query: string, limit: number): PointDto[] {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const hits = points.filter(p => {
    const haystack = normalizeSearchText(`${p.district} ${p.village} ${p.location} ${p.route}`);
    return terms.every(t => haystack.includes(t));
  });
  hits.sort((a, b) => timeKey(a.arrivalTime) - timeKey(b.arrivalTime));
  return hits.slice(0, limit).map(p => toDto(p));
}

function sameRoutePoints(points: UnifiedTrashCollectionPoint[], point: UnifiedTrashCollectionPoint): UnifiedTrashCollectionPoint[] {
  const matched = points.filter(p => {
    if (point.vehicleKey) return p.vehicleKey === point.vehicleKey && p.route === point.route;
    // Hsinchu routes regularly cross East/North districts under unique route names
    if (point.source === 'hsinchu') return p.route === point.route;
    return p.route === point.route && p.district === point.district;
  });
  return matched.sort((a, b) => {
    if (a.sequence !== undefined && b.sequence !== undefined && a.sequence !== b.sequence) return a.sequence - b.sequence;
    return timeKey(a.arrivalTime) - timeKey(b.arrivalTime);
  });
}

/** Stops of the same route as `point`, in driving/arrival order. */
export function routeStops(points: UnifiedTrashCollectionPoint[], point: UnifiedTrashCollectionPoint): PointDto[] {
  return sameRoutePoints(points, point).map(p => toDto(p));
}

/** Paginated/centered compact route schedule window for MCP responses. */
export function routeScheduleWindow(
  points: UnifiedTrashCollectionPoint[],
  point: UnifiedTrashCollectionPoint,
  limit = 30,
  offset?: number,
  now?: Date,
): RouteScheduleWindow {
  const ordered = sameRoutePoints(points, point);
  const totalStops = ordered.length;
  let start: number;
  if (offset !== undefined) {
    start = Math.min(offset, totalStops);
  } else if (totalStops <= limit) {
    start = 0;
  } else {
    const idx = ordered.findIndex(p => p.id === point.id);
    const center = idx >= 0 ? idx : 0;
    start = Math.max(0, Math.min(totalStops - limit, center - Math.floor(limit / 2)));
  }
  const slice = ordered.slice(start, start + limit);
  return {
    point: toDto(point, undefined, now),
    totalStops,
    offset: start,
    hasMore: start + slice.length < totalStops,
    routeStops: slice.map(p => toRouteStopDto(p, point.district, now)),
  };
}
