import { CityDataAdapter } from './BaseAdapter';
import { stablePointId } from '../pointId';
import { parseCompactDays } from '../schedule';
import type { CollectionSchedule, HsinchuTrashCollectionPoint, UnifiedTrashCollectionPoint } from '../../types';

function buildHsinchuSchedule(point: HsinchuTrashCollectionPoint): CollectionSchedule | undefined {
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
 * Adapter for Hsinchu City (新竹市) trash collection data
 *
 * Data Source: Hsinchu City Environmental Protection Bureau (7966.hccg.gov.tw)
 * - Static pre-fetched JSON file refreshed weekly
 * - Covers East, North and Xiangshan districts with native WGS84 coordinates and per-stop schedules
 */
export class HsinchuAdapter extends CityDataAdapter<HsinchuTrashCollectionPoint> {
  readonly cityId = 'hsinchu';
  readonly displayName = '新竹市';
  readonly dataUrl = '/hsinchu-trash-collection-points.json';
  readonly dataType = 'static' as const;

  // Boundaries extracted from Taiwan TopoJSON (counties.json, 新竹市)
  readonly bounds = {
    north: 24.854809158743265,
    south: 24.7126691400647,
    east: 121.03245497014242,
    west: 120.8744543181253,
  };

  async fetchRawData(): Promise<HsinchuTrashCollectionPoint[]> {
    return this.fetchJson<HsinchuTrashCollectionPoint[]>(this.dataUrl);
  }

  mapToUnified(point: HsinchuTrashCollectionPoint): UnifiedTrashCollectionPoint {
    return {
      // Upstream `pointId`, `routeId` and `seq` can shift when routes are re-imported,
      // so identity uses route name + location; BaseAdapter breaks ties with arrivalTime.
      id: stablePointId('hsinchu', point.route, point.location),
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
      source: 'hsinchu',
      schedule: buildHsinchuSchedule(point),
    };
  }
}
