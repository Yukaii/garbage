/**
 * Joining live GPS trucks (src/live/feeds.ts) to our routes and stops.
 */
import type { UnifiedTrashCollectionPoint } from '../types';
import { metres } from '../utils/routeLine';
import type { LiveTruck } from './feeds';

type LngLat = [number, number];

const stopLngLat = (stop: UnifiedTrashCollectionPoint): LngLat => [parseFloat(stop.longitude), parseFloat(stop.latitude)];
const truckLngLat = (truck: LiveTruck): LngLat => [truck.lng, truck.lat];

/** `${source}|${vehicleKey}` → route key (`${source}-${route}`), for labelling trucks on the overview map. */
export function routeKeysByVehicle(routes: Map<string, UnifiedTrashCollectionPoint[]>): Map<string, string> {
  const byVehicle = new Map<string, string>();
  for (const [routeKey, stops] of routes) {
    for (const stop of stops) {
      if (stop.vehicleKey) byVehicle.set(`${stop.source}|${stop.vehicleKey}`, routeKey);
    }
  }
  return byVehicle;
}

/**
 * The live truck serving this route, if one is reporting. A route can carry more than one key
 * (New Taipei route names repeat across districts, so one name can cover two lineids); then
 * the truck nearest `near` (the timetable's estimate) wins.
 */
export function findRouteTruck(stops: UnifiedTrashCollectionPoint[], trucks: LiveTruck[], near?: LngLat | null): LiveTruck | null {
  const keys = new Set(stops.map(stop => stop.vehicleKey).filter(Boolean));
  const candidates = trucks.filter(truck => keys.has(truck.key));
  if (candidates.length <= 1 || !near) return candidates[0] ?? null;
  return candidates.reduce((best, truck) => (metres(near, truckLngLat(truck)) < metres(near, truckLngLat(best)) ? truck : best));
}

/** Within this distance of a stop the truck counts as collecting there. */
const AT_STOP_M = 40;
/** Further than this from every stop, the truck isn't on its route (driving out, at the depot). */
const ON_ROUTE_M = 250;
/** Stops within this much of the closest one's distance are treated as the same spot. */
const SAME_SPOT_M = 30;

/**
 * Where a live truck is along its route, in the same shape as the timetable's `truckStop`:
 * the stop it's at, or the stop it's heading to. Null when it's away from every stop.
 *
 * Routes pass the same street more than once, so when several stops sit at the truck's spot
 * the one closest to the timetable's guess (`expectedIndex`) wins; GPS alone can't tell the
 * passes apart.
 */
export function liveTruckStop(
  stops: UnifiedTrashCollectionPoint[],
  truck: LiveTruck,
  expectedIndex = 0,
): { index: number; atStop: boolean; status: 'active' } | null {
  const position = truckLngLat(truck);
  const distances = stops.map(stop => metres(position, stopLngLat(stop)));
  const closest = Math.min(...distances);
  if (!(closest <= ON_ROUTE_M)) return null;

  // Stops about as close as the closest are the same spot on another pass: take the pass
  // nearest the timetable's guess
  const passes = distances.flatMap((distance, index) => (distance <= closest + SAME_SPOT_M ? [index] : []));
  const nearest = passes.reduce((best, index) => (Math.abs(index - expectedIndex) < Math.abs(best - expectedIndex) ? index : best));
  if (distances[nearest] <= AT_STOP_M) return { index: nearest, atStop: true, status: 'active' };

  // Between stops: if the previous stop is closer than the next, it's on its way to `nearest`
  const previous = nearest > 0 ? distances[nearest - 1] : Infinity;
  const next = nearest < stops.length - 1 ? distances[nearest + 1] : Infinity;
  const index = previous <= next || nearest === stops.length - 1 ? nearest : nearest + 1;
  return { index, atStop: false, status: 'active' };
}

/** Whole minutes since the truck reported (0 for "just now"). */
export function minutesSince(time: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(time)) / 60_000));
}

/** "新北市新店區溪園路395號" → "溪園路395號": the street part, for "near …" (the route header already names the district). */
export function shortPlace(location: string): string {
  // A district only counts when an address follows it: 清淨園區 is a depot, not a district
  const street = location.replace(/^\s*(?:新北市|臺中市|台中市)?\s*(?:[^\s市]{1,3}區(?=\s*\S))?\s*/, '').trim();
  return street || location.trim();
}
