import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { cityRegistry, type City } from '../../src/cities/cityRegistry';
import {
  circleIntersectsBounds,
  findNearby,
  haversineMeters,
  routeScheduleWindow,
  searchPoints,
  type PointDto,
  type RouteStopDto,
} from './query';
import { cityOfPointId, loadCity } from './data';
import { cachedLiveForMcp } from '../live';
import { LIVE_CITIES, LIVE_SOURCES } from '../../src/live/feeds';
import { findNearbyBins, inBinCoverage, loadStreetBins, type StreetBinDto } from './bins';

const cityIds = cityRegistry.getCityIds() as [City, ...City[]];
const citySchema = z.enum(cityIds);

const scheduleSchema = z
  .record(z.string(), z.array(z.number().int().min(1).max(7)))
  .optional()
  .describe('ISO weekdays (1=Mon..7=Sun) per type');

const pointSchema = z.object({
  id: z.string(),
  city: z.string(),
  district: z.string(),
  village: z.string(),
  location: z.string(),
  route: z.string(),
  vehicleKey: z.string().optional().describe('Live GPS key (New Taipei, Taichung)'),
  arrivalTime: z.string(),
  departureTime: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number().optional(),
  schedule: scheduleSchema,
  servesToday: z.boolean().optional(),
});

const routeStopSchema = z.object({
  id: z.string(),
  district: z.string().optional(),
  village: z.string(),
  location: z.string(),
  arrivalTime: z.string(),
  departureTime: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  schedule: scheduleSchema,
  servesToday: z.boolean().optional(),
});

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok<T extends Record<string, unknown>>(data: T, text: string) {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: data,
  };
}

function fail(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

function formatScheduleText(schedule?: Record<string, number[]>, servesToday?: boolean): string {
  if (!schedule) return '';
  const parts = Object.entries(schedule).map(([k, days]) => `${k}:${days.join('')}`);
  if (parts.length === 0) return '';
  return `${parts.join(' ')}${servesToday === undefined ? '' : servesToday ? ' (today)' : ' (not today)'}`;
}

function formatPointLine(p: PointDto): string {
  const place = `${p.city}${p.district}${p.village} ${p.location}`.trim();
  const meta = [
    `route:${p.route}`,
    ...(p.vehicleKey ? [`key:${p.vehicleKey}`] : []),
    `id:${p.id}`,
    ...(p.distanceMeters !== undefined ? [`${p.distanceMeters}m`] : []),
    formatScheduleText(p.schedule, p.servesToday),
  ].filter(Boolean);
  return `- ${p.arrivalTime}-${p.departureTime} ${place} (${meta.join(', ')})`;
}

function formatRouteStopLine(s: RouteStopDto, index: number): string {
  const place = `${s.district ? `${s.district} ` : ''}${s.village ? `${s.village} ` : ''}${s.location}`.trim();
  const sched = formatScheduleText(s.schedule, s.servesToday);
  return `${index}. ${s.arrivalTime}-${s.departureTime} ${place} (id:${s.id}${sched ? `, ${sched}` : ''})`;
}

function formatBinLine(b: StreetBinDto): string {
  const tag = b.kind === 'venue' && b.binCount ? `venue ×${b.binCount}` : b.kind;
  return `- [${tag}] ${b.district} ${b.address} (${b.distanceMeters}m) ${b.mapUrl}`;
}

export function registerTools(server: McpServer): void {
  server.registerTool(
    'list_cities',
    {
      title: 'List supported cities',
      description: 'List supported cities with ids and geographic bounding boxes.',
      inputSchema: z.object({}),
      outputSchema: z.object({
        cities: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            bounds: z.object({ north: z.number(), south: z.number(), east: z.number(), west: z.number() }),
          }),
        ),
      }),
      annotations: readOnly,
    },
    async () => {
      const cities = cityRegistry.getAllAdapters().map(a => ({ id: a.cityId, name: a.displayName, bounds: a.bounds }));
      const lines = cities.map(
        c =>
          `- ${c.id}: ${c.name} (lat ${c.bounds.south.toFixed(2)}..${c.bounds.north.toFixed(2)}, lng ${c.bounds.west.toFixed(2)}..${c.bounds.east.toFixed(2)})`,
      );
      return ok({ cities }, `${cities.length} supported cities:\n${lines.join('\n')}`);
    },
  );

  server.registerTool(
    'find_nearby_points',
    {
      title: 'Find nearby collection points',
      description:
        'Find garbage-truck stops near WGS84 coordinates across 9 supported Taiwan cities, nearest first, with HH:MM arrival/departure times (Asia/Taipei) and weekly schedules. Searches all overlapping cities unless `city` is given.',
      inputSchema: z.object({
        lat: z.number().min(21).max(26),
        lng: z.number().min(118).max(123),
        radiusMeters: z.number().int().min(50).max(2000).default(500),
        limit: z.number().int().min(1).max(20).default(10),
        city: citySchema.optional(),
      }),
      outputSchema: z.object({ points: z.array(pointSchema) }),
      annotations: readOnly,
    },
    async ({ lat, lng, radiusMeters, limit, city }) => {
      const candidates = city
        ? [city]
        : cityIds.filter(c => circleIntersectsBounds(lat, lng, radiusMeters, cityRegistry.getCityBounds(c)));
      if (candidates.length === 0) return fail('That location is outside the supported cities. Use list_cities.');

      try {
        const perCity = await Promise.all(candidates.map(c => loadCity(c)));
        const points = findNearby(perCity.flat(), lat, lng, radiusMeters, limit);
        const header = `${points.length} collection point(s) within ${radiusMeters} m.`;
        return ok({ points }, points.length ? `${header}\n${points.map(formatPointLine).join('\n')}` : header);
      } catch (error) {
        return fail(`Could not load collection data: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );

  server.registerTool(
    'search_points',
    {
      title: 'Search collection points by name',
      description:
        'Search one city\'s stops by district, village, location or route in Traditional Chinese (台/臺 normalized). All space-separated terms must match, e.g. "大安區 安和路".',
      inputSchema: z.object({
        city: citySchema,
        query: z.string().min(1).max(100),
        limit: z.number().int().min(1).max(20).default(10),
      }),
      outputSchema: z.object({ points: z.array(pointSchema) }),
      annotations: readOnly,
    },
    async ({ city, query, limit }) => {
      try {
        const points = searchPoints(await loadCity(city), query, limit);
        const header = `${points.length} match(es) in ${city}.`;
        return ok({ points }, points.length ? `${header}\n${points.map(formatPointLine).join('\n')}` : header);
      } catch (error) {
        return fail(`Could not load collection data: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );

  server.registerTool(
    'get_schedule',
    {
      title: 'Get a stop and its route schedule',
      description:
        'Get one stop by `pointId` plus stops on the same route in order. When a route has more than `limit` stops and `offset` is omitted, returns a window centered on `pointId`; pass `offset` to paginate.',
      inputSchema: z.object({
        pointId: z.string().min(1).max(200),
        limit: z.number().int().min(1).max(50).default(30),
        offset: z.number().int().min(0).optional(),
      }),
      outputSchema: z.object({
        point: pointSchema,
        totalStops: z.number().int(),
        offset: z.number().int(),
        hasMore: z.boolean(),
        routeStops: z.array(routeStopSchema),
      }),
      annotations: readOnly,
    },
    async ({ pointId, limit, offset }) => {
      const city = cityOfPointId(pointId);
      if (!city) return fail(`Unrecognised point id "${pointId}". Ids come from find_nearby_points or search_points.`);
      try {
        const all = await loadCity(city);
        const point = all.find(p => p.id === pointId);
        if (!point) return fail(`No collection point with id "${pointId}".`);
        const data = routeScheduleWindow(all, point, limit, offset);
        const start = data.offset + 1;
        const end = data.offset + data.routeStops.length;
        const range = data.routeStops.length < data.totalStops ? ` (showing ${start}–${end} of ${data.totalStops})` : '';
        const header = `Route ${data.point.route} (${data.point.city}${data.point.district}${data.point.vehicleKey ? `, key:${data.point.vehicleKey}` : ''}) has ${data.totalStops} stop(s)${range}.`;
        const lines = data.routeStops.map((s, i) => formatRouteStopLine(s, data.offset + i + 1));
        return ok(data as unknown as Record<string, unknown>, `${header}\nTarget: ${formatPointLine(data.point)}\n${lines.join('\n')}`);
      } catch (error) {
        return fail(`Could not load collection data: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );

  server.registerTool(
    'get_live_trucks',
    {
      title: 'Live garbage-truck positions',
      description:
        'Real-time truck GPS for New Taipei and Taichung (trucks reporting in the last 10 min). Join `key` with a stop\'s `vehicleKey`. Other cities have no live feed here; use get_schedule for timetables.',
      inputSchema: z.object({
        city: z.enum(LIVE_CITIES),
        lat: z.number().min(21).max(26).optional().describe('With lng: filter & sort nearest'),
        lng: z.number().min(118).max(123).optional(),
        radiusMeters: z.number().int().min(100).max(10000).default(3000),
        limit: z.number().int().min(1).max(100).default(20),
      }),
      outputSchema: z.object({
        city: z.string(),
        fetchedAt: z.string(),
        source: z.string(),
        trucks: z.array(
          z.object({
            car: z.string(),
            key: z.string().describe('Matches stop vehicleKey'),
            latitude: z.number(),
            longitude: z.number(),
            time: z.string(),
            location: z.string().optional(),
            distanceMeters: z.number().optional(),
          }),
        ),
      }),
      annotations: { ...readOnly, idempotentHint: false },
    },
    async ({ city, lat, lng, radiusMeters, limit }) => {
      if ((lat === undefined) !== (lng === undefined)) {
        return fail('Provide both lat and lng together to filter trucks by location.');
      }
      try {
        const feed = await cachedLiveForMcp(city);
        const near = lat !== undefined && lng !== undefined;
        let trucks = feed.trucks.map(({ lng: tLng, lat: tLat, ...truck }) => ({
          ...truck,
          latitude: tLat,
          longitude: tLng,
          ...(near ? { distanceMeters: Math.round(haversineMeters(lat, lng, tLat, tLng)) } : {}),
        }));
        if (near) trucks = trucks.filter(t => (t.distanceMeters ?? 0) <= radiusMeters).sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
        trucks = trucks.slice(0, limit);
        const header = `${trucks.length} truck(s) reporting${near ? ` within ${radiusMeters} m` : ''} in ${city} (as of ${feed.fetchedAt}).`;
        const lines = trucks.map(
          t =>
            `- ${t.car} (key:${t.key}) @ ${t.time}${t.distanceMeters !== undefined ? `, ${t.distanceMeters}m` : ''}${t.location ? `, ${t.location}` : ''} [${t.latitude},${t.longitude}]`,
        );
        return ok(
          { city, fetchedAt: feed.fetchedAt, source: LIVE_SOURCES[city].dataset, trucks },
          trucks.length ? `${header}\n${lines.join('\n')}` : header,
        );
      } catch (error) {
        return fail(`The ${city} live feed is unavailable: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );

  server.registerTool(
    'find_street_bins',
    {
      title: 'Find public trash cans nearby',
      description:
        'Find Taipei public trash cans (行人專用清潔箱) nearest first: `street` (exact kerbside bins) or `venue` (MRT/parks/malls with `binCount`, approx. position). Small litter only — household waste is fined up to NT$6,000 (use find_nearby_points instead). Taipei only.',
      inputSchema: z.object({
        lat: z.number().min(21).max(26),
        lng: z.number().min(118).max(123),
        radiusMeters: z.number().int().min(50).max(2000).default(500),
        limit: z.number().int().min(1).max(20).default(5),
        kind: z.enum(['street', 'venue']).optional(),
      }),
      outputSchema: z.object({
        coverage: z.string(),
        source: z.string(),
        bins: z.array(
          z.object({
            kind: z.enum(['street', 'venue']),
            district: z.string(),
            address: z.string(),
            latitude: z.number(),
            longitude: z.number(),
            distanceMeters: z.number(),
            binCount: z.number().optional(),
            mapUrl: z.string(),
          }),
        ),
      }),
      annotations: readOnly,
    },
    async ({ lat, lng, radiusMeters, limit, kind }) => {
      const meta = { coverage: 'Taipei City', source: 'https://data.gov.tw/dataset/121355' };
      if (!inBinCoverage(lat, lng, radiusMeters)) {
        return ok({ ...meta, bins: [] }, 'No street-bin data here: only Taipei City publishes public trash can locations so far.');
      }
      try {
        const bins = findNearbyBins(await loadStreetBins(), lat, lng, radiusMeters, limit, kind);
        const header = `${bins.length} trash can location(s) within ${radiusMeters} m.`;
        return ok({ ...meta, bins }, bins.length ? `${header}\n${bins.map(formatBinLine).join('\n')}` : header);
      } catch (error) {
        return fail(`Could not load street-bin data: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );
}
