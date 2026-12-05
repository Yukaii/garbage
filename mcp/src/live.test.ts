import { beforeEach, expect, test } from 'bun:test';
import { clearLiveCache, handleLive } from '../live';

const NOW = Date.parse('2026-12-05T21:00:00+08:00');
const TAICHUNG = JSON.stringify([{ car: 'KED-1385', time: '20261205T205439', X: '120.5', Y: '24.2' }]);

function countingFetch(body: string, status = 200) {
  const calls: string[] = [];
  const impl = (async (url: string) => {
    calls.push(url);
    return new Response(body, { status });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

beforeEach(clearLiveCache);

test('serves a city’s trucks with CDN caching and open CORS', async () => {
  const { impl } = countingFetch(TAICHUNG);
  const response = await handleLive(new Request('https://mcp.example/api/live?city=taichung'), impl, NOW);
  expect(response.status).toBe(200);
  expect(response.headers.get('access-control-allow-origin')).toBe('*');
  expect(response.headers.get('cache-control')).toContain('s-maxage=30');
  const body = await response.json();
  expect(body.city).toBe('taichung');
  expect(body.trucks[0].key).toBe('KED1385');
});

test('reads the city from the /live/<city> path', async () => {
  const { impl } = countingFetch(TAICHUNG);
  const response = await handleLive(new Request('https://mcp.example/live/taichung'), impl, NOW);
  expect(response.status).toBe(200);
});

test('warm instances reuse one upstream request', async () => {
  const { impl, calls } = countingFetch(TAICHUNG);
  await handleLive(new Request('https://mcp.example/live/taichung'), impl, NOW);
  await handleLive(new Request('https://mcp.example/live/taichung'), impl, NOW + 5_000);
  expect(calls).toHaveLength(1);
  await handleLive(new Request('https://mcp.example/live/taichung'), impl, NOW + 25_000);
  expect(calls).toHaveLength(2);
});

test('unknown cities are 404, including Kaohsiung until it has a Taiwan-hosted proxy', async () => {
  const { impl, calls } = countingFetch(TAICHUNG);
  const response = await handleLive(new Request('https://mcp.example/live/kaohsiung'), impl, NOW);
  expect(response.status).toBe(404);
  expect(calls).toHaveLength(0);
});

test('an upstream failure is a short-cached 502 and is not memoised', async () => {
  const failing = countingFetch('<html>Request Rejected</html>');
  const response = await handleLive(new Request('https://mcp.example/live/new-taipei'), failing.impl, NOW);
  expect(response.status).toBe(502);
  expect(response.headers.get('cache-control')).toContain('s-maxage=10');
  await Bun.sleep(0);
  const ok = countingFetch('[]');
  expect((await handleLive(new Request('https://mcp.example/live/new-taipei'), ok.impl, NOW + 1_000)).status).toBe(200);
});
