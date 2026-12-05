import { describe, expect, test } from 'bun:test';
import { fetchLiveFeed, normalizePlate, parseNewTaipei, parseTaichung, parseTaipeiTimestamp } from './feeds';

// 2026-12-05 21:00:00 in Taiwan
const NOW = Date.parse('2026-12-05T21:00:00+08:00');

describe('parseTaipeiTimestamp', () => {
  test('reads both cities’ formats as Taiwan time', () => {
    expect(parseTaipeiTimestamp('2026/12/05 20:58:01')).toBe('2026-12-05T20:58:01+08:00');
    expect(parseTaipeiTimestamp('2026/1/5 8:05:09')).toBe('2026-01-05T08:05:09+08:00');
    expect(parseTaipeiTimestamp('20261205T205439')).toBe('2026-12-05T20:54:39+08:00');
    expect(parseTaipeiTimestamp('yesterday')).toBeNull();
  });
});

test('normalizePlate ignores dashes, spaces and case', () => {
  expect(normalizePlate('KED-1385')).toBe('KED1385');
  expect(normalizePlate(' ked 1385')).toBe('KED1385');
});

describe('parseNewTaipei', () => {
  const row = {
    lineid: '234007',
    car: 'KEV-8227',
    time: '2026/12/05 20:58:01',
    location: '新北市永和區福和路1號',
    longitude: '121.52606',
    latitude: '25.0096466666667',
    cityid: '6500400',
    cityname: '永和區',
  };

  test('keys trucks by lineid', () => {
    expect(parseNewTaipei([row], NOW)).toEqual([
      { car: 'KEV-8227', key: '234007', lng: 121.52606, lat: 25.0096466666667, time: '2026-12-05T20:58:01+08:00', location: '新北市永和區福和路1號' },
    ]);
  });

  test('drops stale, out-of-Taiwan and malformed rows', () => {
    const trucks = parseNewTaipei(
      [
        { ...row, car: 'OLD', time: '2026/12/05 20:40:00' },
        { ...row, car: 'ZERO', longitude: '0', latitude: '0' },
        { ...row, car: 'NOTIME', time: '' },
        { ...row, car: 'NOKEY', lineid: '' },
        'junk',
      ],
      NOW,
    );
    expect(trucks).toEqual([]);
  });

  test('rejects a non-array body', () => {
    expect(() => parseNewTaipei({ error: 'x' }, NOW)).toThrow();
  });
});

describe('parseTaichung', () => {
  const row = { lineid: '24908', car: 'KED-1385', time: '20261205T205439', location: '山腳里', X: '120.549457', Y: '24.213563', SpeedValue: '0', OverSpeed: 'N' };

  test('keys trucks by normalised plate and keeps each truck’s latest position', () => {
    const trucks = parseTaichung([row, { ...row, time: '20261205T205900', X: '120.55' }], NOW);
    expect(trucks).toHaveLength(1);
    expect(trucks[0]).toMatchObject({ car: 'KED-1385', key: 'KED1385', lng: 120.55, time: '2026-12-05T20:59:00+08:00' });
  });

  test('drops the long-parked trucks the feed keeps listing', () => {
    expect(parseTaichung([{ ...row, time: '20250929T090437' }], NOW)).toEqual([]);
  });
});

describe('fetchLiveFeed', () => {
  const fakeFetch = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;

  test('parses a good response', async () => {
    const feed = await fetchLiveFeed(
      'taichung',
      fakeFetch(JSON.stringify([{ car: 'KED-1385', time: '20261205T205439', X: '120.5', Y: '24.2' }])),
      NOW,
    );
    expect(feed.city).toBe('taichung');
    expect(feed.trucks.map(truck => truck.key)).toEqual(['KED1385']);
  });

  test('treats the firewall’s HTML rejection page as an error', async () => {
    await expect(fetchLiveFeed('new-taipei', fakeFetch('<html><head><title>Request Rejected</title>'), NOW)).rejects.toThrow('did not return JSON');
  });

  test('treats an HTTP error as an error', async () => {
    await expect(fetchLiveFeed('new-taipei', fakeFetch('', 503), NOW)).rejects.toThrow('HTTP 503');
  });
});
