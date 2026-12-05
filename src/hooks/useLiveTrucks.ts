import { useEffect, useState } from 'react';
import { isLiveCity, MAX_POSITION_AGE_MS, type LiveCity, type LiveFeed } from '../live/feeds';

/**
 * The proxy on the MCP's Vercel project (mcp/live.ts); responses are CDN-cached for 30 s.
 * VITE_LIVE_API points elsewhere for development, e.g. `http://localhost:3939/live` (`bun mcp/dev.ts`).
 */
const LIVE_API: string = import.meta.env.VITE_LIVE_API || 'https://mcp.garbage.yukai.dev/live';
const POLL_MS = 30_000;

export type LiveFeedState = { status: 'ok'; feed: LiveFeed } | { status: 'error' };

/**
 * Live truck positions for the given cities that have a feed (New Taipei, Taichung), refreshed
 * every 30 s while the page is visible. A city whose feed fails reads `error`, so the map can
 * fall back to timetable estimates.
 */
export function useLiveTrucks(cities: readonly string[]): Partial<Record<LiveCity, LiveFeedState>> {
  const liveCities = cities.filter(isLiveCity).sort();
  const citiesKey = liveCities.join(',');
  const [feeds, setFeeds] = useState<Partial<Record<LiveCity, LiveFeedState>>>({});

  useEffect(() => {
    if (!citiesKey) return;
    const wanted = citiesKey.split(',') as LiveCity[];
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const results = await Promise.all(
        wanted.map(async (city): Promise<[LiveCity, LiveFeedState]> => {
          // No throw inside the try: React Compiler can't compile that (COMPILER_REPORT=1)
          const response = await fetch(`${LIVE_API}/${city}`, { signal: current.signal }).catch(() => null);
          const feed = response?.ok ? ((await response.json().catch(() => null)) as LiveFeed | null) : null;
          return [city, feed?.trucks ? { status: 'ok', feed } : { status: 'error' }];
        }),
      );
      if (current.signal.aborted) return;
      setFeeds(previous => {
        const next = { ...previous };
        for (const [city, state] of results) {
          // One failed poll doesn't throw away positions that are still fresh enough to show
          const kept = previous[city];
          const stillFresh = kept?.status === 'ok' && Date.now() - Date.parse(kept.feed.fetchedAt) < MAX_POSITION_AGE_MS / 2;
          next[city] = state.status === 'error' && stillFresh ? kept : state;
        }
        return next;
      });
      timer = setTimeout(poll, POLL_MS);
    };

    // Back from another tab or app: refresh now instead of showing positions from minutes ago
    const onVisibility = () => {
      if (document.visibilityState === 'visible') poll();
      else clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', onVisibility);
    poll();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(timer);
      controller?.abort();
    };
  }, [citiesKey]);

  return feeds;
}
