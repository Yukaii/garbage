import { getPointStatus, interpolateTruckPosition, truckSegment } from '../api';
import type { UnifiedTrashCollectionPoint } from '../types';
import type { TaipeiClock } from '../utils/taipeiTime';

/**
 * Where the timetable says a route's truck is right now (straight between stops), or null when
 * it isn't out on the route: not collected today, before its first stop, after its last, or
 * between two trips (Taipei's 第1車 → 第2車), when it's somewhere we can't know.
 *
 * Used for every city without a live GPS feed, and always labelled as an estimate.
 */
export function estimateTruckPosition(
  stops: UnifiedTrashCollectionPoint[],
  clock: TaipeiClock,
): { lng: number; lat: number; segment: ReturnType<typeof truckSegment> } | null {
  if (stops.length === 0 || stops.every(stop => getPointStatus(stop, clock) === 'off')) return null;
  const position = interpolateTruckPosition(stops, clock.minutes);
  if (position?.status !== 'active') return null;
  const segment = truckSegment(stops, clock.minutes);
  if (segment && stops[segment.from].carSeq !== stops[segment.to].carSeq) return null;
  return { lng: position.lng, lat: position.lat, segment };
}
