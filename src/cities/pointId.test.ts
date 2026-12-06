import { describe, expect, test } from 'bun:test';
import { ensureUniqueIds, legacyIdCity, stablePointId } from './pointId';
import { TaipeiAdapter } from './adapters/TaipeiAdapter';
import { NewTaipeiAdapter } from './adapters/NewTaipeiAdapter';
import { KeelungAdapter } from './adapters/KeelungAdapter';
import { TaoyuanAdapter } from './adapters/TaoyuanAdapter';
import { HsinchuAdapter } from './adapters/HsinchuAdapter';
import type {
  HsinchuTrashCollectionPoint,
  KeelungTrashCollectionPoint,
  NewTaipeiTrashCollectionPoint,
  TaipeiTrashCollectionPoint,
  TaoyuanTrashCollectionPoint,
} from '../types';

describe('stablePointId', () => {
  // These IDs are stored in users' browsers and in shared links. If this test fails,
  // the hash changed: every saved star and link would break. Don't update the snapshot.
  test('is frozen', () => {
    expect(stablePointId('taipei', '天母-1', '第1車', '臺北市士林區天母西路48號')).toBe('taipei-s1avvxuv7fzp');
  });

  test('ignores surrounding whitespace, not content', () => {
    expect(stablePointId('x', ' a ', 'b')).toBe(stablePointId('x', 'a', 'b'));
    expect(stablePointId('x', 'a', 'b')).not.toBe(stablePointId('x', 'ab', ''));
  });
});

describe('ensureUniqueIds', () => {
  test('breaks ties with the arrival time, then a counter', () => {
    const points = [
      { id: 'a', arrivalTime: '0700' },
      { id: 'a', arrivalTime: '0900' },
      { id: 'a', arrivalTime: '0900' },
      { id: 'b', arrivalTime: '0700' },
    ];
    expect(ensureUniqueIds(points).map(p => p.id)).toEqual(['a', 'a-0900', 'a-0900-2', 'b']);
  });
});

describe('IDs survive upstream renumbering', () => {
  const taipeiRow = (over: Partial<TaipeiTrashCollectionPoint>) =>
    ({ _id: 1, 路線: '天母-1', 車次: '第1車', 地點: '天母西路48號', 抵達時間: '1830', 離開時間: '1835', ...over }) as TaipeiTrashCollectionPoint;

  test('Taipei ignores the row number', () => {
    const adapter = new TaipeiAdapter();
    expect(adapter.mapToUnified(taipeiRow({ _id: 1 })).id).toBe(adapter.mapToUnified(taipeiRow({ _id: 999 })).id);
  });

  test('New Taipei ignores the rank but keeps it as the stop order', () => {
    const adapter = new NewTaipeiAdapter();
    const row = (rank: string) =>
      ({ lineid: '207001', linename: 'A路線', rank, name: '獅頭路15-1號', time: '13:00' }) as NewTaipeiTrashCollectionPoint;
    expect(adapter.mapToUnified(row('1')).id).toBe(adapter.mapToUnified(row('2')).id);
    expect(adapter.mapToUnified(row('7')).sequence).toBe(7);
  });

  test('Taoyuan ignores seq, poiId, and route version in routingId', () => {
    const adapter = new TaoyuanAdapter();
    const row = (over: Partial<TaoyuanTrashCollectionPoint>): TaoyuanTrashCollectionPoint => ({
      district: '桃園區',
      village: '泰山里',
      routingId: 'lagi2-003_4_1',
      route: '桃園區 中路區第一區',
      poiId: 25279,
      seq: 1,
      location: '泰成路62巷67號至37號',
      arrivalTime: '1655',
      departureTime: '1700',
      longitude: '121.29755',
      latitude: '24.9888',
      garbageDays: '12456',
      ...over,
    });
    const first = adapter.mapToUnified(row({}));
    const renumbered = adapter.mapToUnified(row({ seq: 5, poiId: 99999, routingId: 'lagi2-003_5_1' }));
    expect(first.id).toBe(renumbered.id);
    expect(first.id.startsWith('taoyuan-')).toBe(true);
    expect(renumbered.sequence).toBe(5);
  });

  test('Hsinchu ignores seq, pointId, and routeId', () => {
    const adapter = new HsinchuAdapter();
    const row = (over: Partial<HsinchuTrashCollectionPoint>): HsinchuTrashCollectionPoint => ({
      district: '香山區',
      routeId: '161',
      route: '5-3頂埔牛埔路口(次、下午)',
      pointId: '427',
      seq: 16,
      location: '牛埔路349巷',
      arrivalTime: '1246',
      departureTime: '1247',
      longitude: '120.9441',
      latitude: '24.79765',
      garbageDays: '12456',
      recyclingDays: '15',
      foodscrapsDays: '12456',
      ...over,
    });
    const first = adapter.mapToUnified(row({}));
    const renumbered = adapter.mapToUnified(row({ seq: 20, pointId: '99999', routeId: '888' }));
    expect(first.id).toBe(renumbered.id);
    expect(first.id.startsWith('hsinchu-')).toBe(true);
    expect(renumbered.sequence).toBe(20);
  });

  test('Keelung ignores seq, stopId, and routeId', () => {
    const adapter = new KeelungAdapter();
    const row = (over: Partial<KeelungTrashCollectionPoint>): KeelungTrashCollectionPoint => ({
      district: '暖暖區',
      routeId: '65fab3f3d8d36e9688b82f69',
      route: '1-1暖暖區八堵路185巷95號',
      stopId: '65f15b315e1fc1c5020f61be',
      seq: 1,
      location: '八堵路185巷95號',
      arrivalTime: '1747',
      departureTime: '1750',
      longitude: '121.7252',
      latitude: '25.10089',
      garbageDays: '12456',
      recyclingDays: '246',
      foodscrapsDays: '12456',
      ...over,
    });
    const first = adapter.mapToUnified(row({}));
    const renumbered = adapter.mapToUnified(row({ seq: 4, stopId: 'new-stop', routeId: 'new-route' }));
    expect(first.id).toBe(renumbered.id);
    expect(first.id.startsWith('keelung-')).toBe(true);
    expect(renumbered.sequence).toBe(4);
  });
});

describe('legacyIdCity', () => {
  test.each([
    ['taipei-1234', 'taipei'],
    ['new-taipei-207001-12', 'new-taipei'],
    ['taichung-KEQ-0315-321-d1-garbage', 'taichung'],
    ['taichung-KEQ-0315--d7-recycling', 'taichung'],
    ['kaohsiung-120.423699_22.659096-KEM-1760', 'kaohsiung'],
  ])('%s is legacy (%s)', (id, city) => expect(legacyIdCity(id)).toBe(city as never));

  test.each([
    'taipei-s1avvxuv7fzp',
    'new-taipei-s1n8gmh7cejk',
    'new-taipei-s1n8gmh7cejk-1830', // tie-broken stable ID
    'taichung-sl53mlmwom2',
    'kaohsiung-s2b3c4d5e6f',
  ])('%s is current', id => expect(legacyIdCity(id)).toBeNull());
});
