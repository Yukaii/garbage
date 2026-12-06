import { afterEach, describe, expect, test } from 'bun:test';
import { findNearbyBins, inBinCoverage, loadStreetBins, resetBinCacheForTests } from './bins';
import { parseStreetBins } from '../../src/utils/streetBins';

const bins = parseStreetBins([
  { 行政區: '中正區', 地址: '公園路台大醫院公車站旁', 經度: 121.5168, 緯度: 25.0413, 備註: '嚴禁投入家用垃圾', kind: 'street' },
  { 行政區: '中正區', 地址: '中山南路20號（國家圖書館）', 經度: 121.5168, 緯度: 25.0365, 備註: '嚴禁投入家用垃圾', kind: 'street' },
  { 行政區: '中正區', 地址: '中正紀念堂', 經度: 121.5218, 緯度: 25.0347, 備註: '12處', kind: 'venue' },
]);

afterEach(() => resetBinCacheForTests());

describe('findNearbyBins', () => {
  test('nearest first, within the radius, with a map link', () => {
    const found = findNearbyBins(bins, 25.0412, 121.5168, 600, 10);
    expect(found.map(b => [b.address, b.distanceMeters])).toEqual([
      ['公園路台大醫院公車站旁', 11],
      ['中山南路20號（國家圖書館）', 523],
    ]);
    expect(found[0]!.mapUrl).toBe('https://garbage.yukai.dev/?lat=25.041300&lng=121.516800&zoom=18&bins=1');
  });

  test('venues carry their bin count; kind filters', () => {
    const venues = findNearbyBins(bins, 25.0347, 121.5218, 300, 10, 'venue');
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({ kind: 'venue', address: '中正紀念堂', binCount: 12, distanceMeters: 0 });
    expect(findNearbyBins(bins, 25.0347, 121.5218, 300, 10, 'street')).toEqual([]);
  });

  test('limit caps the results', () => {
    expect(findNearbyBins(bins, 25.0412, 121.5168, 2000, 2)).toHaveLength(2);
  });
});

test('coverage is Taipei only and accounts for search radius', () => {
  expect(inBinCoverage(25.0413, 121.5168)).toBe(true);
  expect(inBinCoverage(22.6273, 120.3014)).toBe(false);
  expect(inBinCoverage(25.03, 121.445, 0)).toBe(false);
  expect(inBinCoverage(25.03, 121.445, 2000)).toBe(true);
});

test('loadStreetBins caches, and drops a failed load so the next call retries', async () => {
  let calls = 0;
  const failing = (async () => {
    calls++;
    return new Response('nope', { status: 503 });
  }) as unknown as typeof fetch;
  await expect(loadStreetBins(failing)).rejects.toThrow('HTTP 503');
  const rows = [{ 行政區: '中正區', 地址: 'A', 經度: 121.5, 緯度: 25.04, kind: 'street' }];
  const ok = (async () => {
    calls++;
    return new Response(JSON.stringify(rows));
  }) as unknown as typeof fetch;
  expect(await loadStreetBins(ok)).toHaveLength(1);
  expect(await loadStreetBins(ok)).toHaveLength(1);
  expect(calls).toBe(2);
});
