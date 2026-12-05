import { CityDataAdapter } from './BaseAdapter';
import { stablePointId } from '../pointId';
import { parseCompactDays } from '../schedule';
import type { CollectionSchedule, TaoyuanTrashCollectionPoint, UnifiedTrashCollectionPoint } from '../../types';

function buildTaoyuanSchedule(point: TaoyuanTrashCollectionPoint): CollectionSchedule | undefined {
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
 * Adapter for Taoyuan City (桃園市) trash collection data
 *
 * Data Source: Taoyuan Environmental Management Office (route.tyoem.gov.tw)
 * - Static pre-fetched JSON file refreshed weekly
 * - Covers all 13 districts with native WGS84 coordinates and per-stop schedules
 * - Departure time defaults to +5 minutes from arrivalTime (set during refresh)
 */
export class TaoyuanAdapter extends CityDataAdapter<TaoyuanTrashCollectionPoint> {
  readonly cityId = 'taoyuan';
  readonly displayName = '桃園市';
  readonly dataUrl = '/taoyuan-trash-collection-points.json';
  readonly dataType = 'static' as const;

  // Boundaries extracted from Taiwan TopoJSON (counties.json, id 68000)
  readonly bounds = {
    north: 25.123588648807207,
    south: 24.58649468509812,
    east: 121.47999675925347,
    west: 120.98196775506092,
  };

  async fetchRawData(): Promise<TaoyuanTrashCollectionPoint[]> {
    return this.fetchJson<TaoyuanTrashCollectionPoint[]>(this.dataUrl);
  }

  mapToUnified(point: TaoyuanTrashCollectionPoint): UnifiedTrashCollectionPoint {
    return {
      // `seq`, `poiId`, and route `ver` inside `routingId` can shift on portal updates,
      // so identity uses the disambiguated route name + location; ties break on arrivalTime.
      id: stablePointId('taoyuan', point.route, point.location),
      sequence: point.seq || undefined,
      city: this.displayName,
      district: point.district,
      village: point.village,
      location: point.location,
      route: point.route,
      carSeq: point.route,
      arrivalTime: point.arrivalTime,
      departureTime: point.departureTime,
      longitude: point.longitude,
      latitude: point.latitude,
      source: 'taoyuan',
      schedule: buildTaoyuanSchedule(point),
    };
  }
}
