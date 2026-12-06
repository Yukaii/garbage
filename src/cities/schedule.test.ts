import { describe, expect, test } from 'bun:test';
import { MON_TUE_THU_FRI_SAT, nextServiceDay, servesOn, summarizeWeekdayCoverage, typesOn } from './schedule';
import { compareRouteOrder, fetchMultipleCities, getCitiesInViewport, getPointStatus } from '../api';
import { cityRegistry } from './cityRegistry';
import { getCityFromPointId } from '../utils/share';
import { taipeiClock, weekdayLabel } from '../utils/taipeiTime';
import type { UnifiedTrashCollectionPoint } from '../types';

describe('taipeiClock', () => {
  test('uses Taiwan time whatever the device timezone', () => {
    // 2026-11-11 (Wed) 17:30 UTC is Thursday 01:30 in Taiwan
    expect(taipeiClock(new Date('2026-11-11T17:30:00Z'))).toEqual({ minutes: 90, weekday: 4 });
  });

  test('midnight is minute 0, not 24:00', () => {
    expect(taipeiClock(new Date('2026-11-15T16:00:00Z'))).toEqual({ minutes: 0, weekday: 1 });
  });

  test('labels', () => expect([1, 3, 7].map(weekdayLabel)).toEqual(['週一', '週三', '週日']));
});

const point = (over: Partial<UnifiedTrashCollectionPoint> = {}): UnifiedTrashCollectionPoint => ({
  id: 'p', city: '新北市', district: '板橋區', village: '', location: '文化路', route: 'A',
  arrivalTime: '1830', departureTime: '1840', longitude: '121.4', latitude: '25.0', source: 'new-taipei',
  ...over,
});

describe('schedule helpers', () => {
  const monThu = { garbage: [1, 4], recycling: [4] };

  test('servesOn: any type counts; no schedule means served', () => {
    expect(servesOn({ schedule: monThu }, 4)).toBe(true);
    expect(servesOn({ schedule: monThu }, 3)).toBe(false);
    expect(servesOn({}, 3)).toBe(true);
  });

  test('typesOn lists what is collected that day', () => {
    expect(typesOn(monThu, 4)).toEqual(['garbage', 'recycling']);
    expect(typesOn(monThu, 1)).toEqual(['garbage']);
  });

  test('nextServiceDay wraps around the week', () => {
    expect(nextServiceDay(monThu, 2)).toBe(4);
    expect(nextServiceDay(monThu, 5)).toBe(1);
    expect(nextServiceDay(monThu, 4)).toBe(1);
    expect(nextServiceDay({}, 1)).toBeNull();
  });

  test('summarizeWeekdayCoverage detects uniform off days, sparse days, and unscheduled stops', () => {
    const uniform = summarizeWeekdayCoverage([
      { schedule: { garbage: MON_TUE_THU_FRI_SAT } },
      { schedule: { recycling: MON_TUE_THU_FRI_SAT } },
    ]);
    expect(uniform.uniform).toBe(true);
    expect(uniform.activeDays).toEqual([1, 2, 4, 5, 6]);
    expect(uniform.offDays).toEqual([3, 7]);
    expect(uniform.sparseDays).toEqual([]);

    const mixed = summarizeWeekdayCoverage([
      ...Array.from({ length: 19 }, () => ({ schedule: { garbage: [1, 2, 4, 5, 6] } })),
      { schedule: { garbage: [1, 2, 3, 4, 5, 6] } },
    ]);
    expect(mixed.uniform).toBe(false);
    expect(mixed.activeDays).toEqual([1, 2, 4, 5, 6]);
    expect(mixed.sparseDays).toEqual([3]);
    expect(mixed.offDays).toEqual([7]);
    expect(mixed.counts[3]).toBe(1);

    expect(summarizeWeekdayCoverage([{}]).scheduledCount).toBe(0);
  });
});

describe('getPointStatus', () => {
  const p = point({ schedule: { garbage: [1, 4] } });

  test('a stop not served today is off, not active', () => {
    expect(getPointStatus(p, { minutes: 18 * 60 + 35, weekday: 3 })).toBe('off');
    expect(getPointStatus(p, { minutes: 18 * 60 + 35, weekday: 4 })).toBe('active');
    expect(getPointStatus(p, { minutes: 17 * 60, weekday: 4 })).toBe('upcoming');
  });

  test('Taipei applies the citywide Wednesday/Sunday break', async () => {
    const taipei = cityRegistry.getAdapter('taipei').mapToUnified({
      路線: 'R', 車次: '1', 地點: 'X', 抵達時間: '1830', 離開時間: '1840',
    } as never);
    const at = (weekday: number) => getPointStatus(taipei, { minutes: 18 * 60 + 35, weekday });
    expect([1, 2, 3, 4, 5, 6, 7].map(at)).toEqual(['active', 'active', 'off', 'active', 'active', 'active', 'off']);
  });
});

test('compareRouteOrder prefers the published sequence', () => {
  const a = point({ sequence: 2, arrivalTime: '0700' });
  const b = point({ sequence: 1, arrivalTime: '0900' });
  expect([a, b].sort(compareRouteOrder)).toEqual([b, a]);
});

test('fetchMultipleCities keeps the cities that loaded', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) =>
    String(url).includes('kaohsiung')
      ? new Response('[]')
      : new Response('oops', { status: 500 })) as typeof fetch;
  try {
    const result = await fetchMultipleCities(['taichung', 'kaohsiung']);
    expect(result.loaded).toEqual(['kaohsiung']);
    expect(result.failed).toEqual(['taichung']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('viewport and share helpers include keelung, taoyuan, hsinchu, changhua and yunlin', () => {
  // Keelung center (仁愛區 / 信義區) overlaps New Taipei's outer bounding box
  const keelungView = getCitiesInViewport({ north: 25.15, south: 25.11, east: 121.76, west: 121.72 }, 12);
  expect(keelungView).toContain('keelung');
  expect(keelungView).toContain('new-taipei');
  expect(getCitiesInViewport({ north: 25.15, south: 25.11, east: 121.76, west: 121.72 }, 9)).toEqual([]);
  expect(getCityFromPointId('keelung-abc123')).toBe('keelung');

  // Hsinchu City center (東區 / 北區)
  const hsinchuView = getCitiesInViewport({ north: 24.82, south: 24.78, east: 121.0, west: 120.95 }, 12);
  expect(hsinchuView).toContain('hsinchu');
  // Multi-city viewport straddling Hsinchu City (東區) and Taoyuan (楊梅/新屋 south-west corner)
  const hsinchuTaoyuanBorder = getCitiesInViewport({ north: 24.86, south: 24.8, east: 121.04, west: 120.96 }, 12);
  expect(hsinchuTaoyuanBorder).toContain('hsinchu');
  expect(hsinchuTaoyuanBorder).toContain('taoyuan');
  expect(getCitiesInViewport({ north: 24.82, south: 24.78, east: 121.0, west: 120.95 }, 9)).toEqual([]);
  expect(getCityFromPointId('hsinchu-abc123')).toBe('hsinchu');

  // Taoyuan center (桃園區 / 中壢區)
  expect(getCitiesInViewport({ north: 25.02, south: 24.94, east: 121.34, west: 121.2 }, 12)).toContain('taoyuan');
  // Multi-city viewport straddling New Taipei (林口) and Taoyuan (龜山)
  const borderCities = getCitiesInViewport({ north: 25.08, south: 25.02, east: 121.42, west: 121.32 }, 12);
  expect(borderCities).toContain('taoyuan');
  expect(borderCities).toContain('new-taipei');
  // MIN_DATA_LOAD_ZOOM restriction still blocks loading below zoom 10
  expect(getCitiesInViewport({ north: 25.02, south: 24.94, east: 121.34, west: 121.2 }, 9)).toEqual([]);
  expect(getCityFromPointId('taoyuan-abc123')).toBe('taoyuan');

  expect(getCitiesInViewport({ north: 24.12, south: 24.02, east: 120.6, west: 120.48 }, 12)).toContain('changhua');
  expect(getCitiesInViewport({ north: 23.75, south: 23.65, east: 120.58, west: 120.45 }, 12)).toContain('yunlin');
  expect(getCitiesInViewport({ north: 24.12, south: 24.02, east: 120.6, west: 120.48 }, 8)).toEqual([]);
  expect(getCityFromPointId('changhua-abc123')).toBe('changhua');
  expect(getCityFromPointId('yunlin-xyz789')).toBe('yunlin');
});
