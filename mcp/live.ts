import { fetchLiveFeed, isLiveCity, type LiveCity, type LiveFeed } from '../src/live/feeds';

/**
 * GET /live/<city> → live truck positions for New Taipei or Taichung (see src/live/feeds.ts).
 *
 * The site can't call New Taipei's feed itself (its CORS allows only data.ntpc.gov.tw and its
 * firewall rejects foreign Origin headers), and both city servers deserve protection from a
 * popular map polling them directly. Vercel's CDN caches each response for 30 s, so upstream
 * load stays at about two requests a minute per city however many people are watching.
 */

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const OK_CACHE = 'public, max-age=15, s-maxage=30, stale-while-revalidate=30';
// A failing upstream is retried soon, but not by every visitor at once
const ERROR_CACHE = 'public, max-age=10, s-maxage=10';

/** Warm instances share one upstream request per city per 20 s (the CDN usually answers first). */
const MEMORY_TTL_MS = 20_000;
const memory = new Map<LiveCity, { at: number; feed: Promise<LiveFeed> }>();
const mcpMemory = new Map<LiveCity, { at: number; feed: Promise<LiveFeed> }>();

const LIVE_PROXY_BASE = (
  process.env.LIVE_API_URL ?? (process.env.VERCEL === '1' ? 'https://mcp.garbage.yukai.dev' : '')
).replace(/\/$/, '');

/** One city's feed directly from upstream, cached per warm instance (used by /live/<city>). */
export function cachedFeed(city: LiveCity, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<LiveFeed> {
  const hit = memory.get(city);
  if (hit && now - hit.at < MEMORY_TTL_MS) return hit.feed;
  const feed = fetchLiveFeed(city, fetchImpl, now);
  memory.set(city, { at: now, feed });
  feed.catch(() => memory.delete(city));
  return feed;
}

async function fetchViaCdnProxy(city: LiveCity, baseUrl: string, fetchImpl: typeof fetch): Promise<LiveFeed> {
  const response = await fetchImpl(`${baseUrl}/live/${city}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`CDN live proxy returned HTTP ${response.status}`);
  const body = (await response.json()) as Partial<LiveFeed>;
  if (body?.city !== city || typeof body.fetchedAt !== 'string' || !Array.isArray(body.trucks)) {
    throw new Error('CDN live proxy returned invalid feed shape');
  }
  return body as LiveFeed;
}

/**
 * Live feed for the get_live_trucks MCP tool.
 * In production on Vercel, reads through /live/<city> to share the 30 s CDN cache with the web map
 * (avoiding duplicate upstream round-trips), falling back to direct fetch if the proxy fails.
 */
export function cachedLiveForMcp(
  city: LiveCity,
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
  proxyBase = LIVE_PROXY_BASE,
): Promise<LiveFeed> {
  if (!proxyBase) return cachedFeed(city, fetchImpl, now);
  const hit = mcpMemory.get(city);
  if (hit && now - hit.at < MEMORY_TTL_MS) return hit.feed;
  const feed = fetchViaCdnProxy(city, proxyBase, fetchImpl).catch(() => cachedFeed(city, fetchImpl, now));
  mcpMemory.set(city, { at: now, feed });
  feed.catch(() => mcpMemory.delete(city));
  return feed;
}

function json(body: unknown, status: number, cache: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });
}

export async function handleLive(request: Request, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405, 'no-store');

  const url = new URL(request.url);
  // Rewritten from /live/<city>; /api/live?city=<city> works too
  const city = url.searchParams.get('city') ?? url.pathname.split('/').filter(Boolean).pop() ?? '';
  if (!isLiveCity(city)) return json({ error: `No live feed for "${city}"`, cities: ['new-taipei', 'taichung'] }, 404, 'public, s-maxage=3600');

  try {
    return json(await cachedFeed(city, fetchImpl, now), 200, OK_CACHE);
  } catch (error) {
    console.error(`live ${city}:`, error);
    return json({ error: `The ${city} feed is unavailable` }, 502, ERROR_CACHE);
  }
}

/** Test hook: forget cached feeds between cases. */
export function clearLiveCache(): void {
  memory.clear();
  mcpMemory.clear();
}

const handler = (request: Request) => handleLive(request);
export { handler as GET, handler as OPTIONS };
