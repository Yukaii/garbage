import { CityDataAdapter } from './BaseAdapter';
import { stablePointId } from '../pointId';
import { parseCompactDays } from '../schedule';
import type { CollectionSchedule, KeelungTrashCollectionPoint, UnifiedTrashCollectionPoint } from '../../types';

function buildKeelungSchedule(point: KeelungTrashCollectionPoint): CollectionSchedule | undefined {
  const garbage = point.garbageDays ? parseCompactDays(point.garbageDays) : undefined;
  const recycling = point.recyclingDays ? parseCompactDays(point.recyclingDays) : undefined;
  const foodscraps = point.foodscrapsDays ? parseCompactDays(point.foodscrapsDays) : undefined;

  const schedule: CollectionSchedule = {
    ...(garbage?.length ? { garbage } : {}),
    ...(recycling?.length ? { recycling } : {}),
    ...(foodscraps?.length ? { foodscraps } : {}),
  };
  return Object.keys(schedule).length > 0 ? schedule : undefined;
}

/**
 * Adapter for Keelung City (基隆市) trash collection data
 *
 * Data Source: Keelung City Environmental Protection Bureau (green-cycle.klcg.gov.tw)
 * - Static pre-fetched JSON file refreshed weekly
 * - Covers all 7 districts with native WGS84 coordinates and per-route schedules
 */
export class KeelungAdapter extends CityDataAdapter<KeelungTrashCollectionPoint> {
  readonly cityId = 'keelung';
  readonly displayName = '基隆市';
  readonly dataUrl = '/keelung-trash-collection-points.json';
  readonly dataType = 'static' as const;

  // Boundaries extracted from Taiwan TopoJSON (counties.json, 基隆市)
  readonly bounds = {
    north: 25.17660052054992,
    south: 25.05275114767732,
    east: 121.80709916780863,
    west: 121.6267442368247,
  };

  async fetchRawData(): Promise<KeelungTrashCollectionPoint[]> {
    return this.fetchJson<KeelungTrashCollectionPoint[]>(this.dataUrl);
  }

  mapToUnified(point: KeelungTrashCollectionPoint): UnifiedTrashCollectionPoint {
    return {
      // Upstream Mongo `_id`, `stopId` and `seq` can shift when routes are re-saved,
      // so identity uses route name + location; BaseAdapter breaks ties with arrivalTime.
      id: stablePointId('keelung', point.route, point.location),
      sequence: point.seq || undefined,
      city: this.displayName,
      district: point.district,
      village: '',
      location: point.location,
      route: point.route,
      carSeq: point.route,
      arrivalTime: point.arrivalTime,
      departureTime: point.departureTime,
      longitude: point.longitude,
      latitude: point.latitude,
      source: 'keelung',
      schedule: buildKeelungSchedule(point),
    };
  }
}
