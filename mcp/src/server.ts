import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { cityRegistry, type City } from '../../src/cities/cityRegistry';
import { circleIntersectsBounds, findNearby, haversineMeters, routeStops, searchPoints, toDto, type PointDto } from './query';
import { cityOfPointId, loadCity } from './data';
import { cachedFeed } from '../live';
import { LIVE_CITIES, LIVE_SOURCES } from '../../src/live/feeds';
import { findNearbyBins, inBinCoverage, loadStreetBins } from './bins';

const cityIds = cityRegistry.getCityIds() as [City, ...City[]];
const citySchema = z.enum(cityIds).describe(`City id: ${cityIds.join(', ')}`);

const pointSchema = z.object({
  id: z.string(),
  city: z.string(),
  district: z.string(),
  village: z.string(),
  location: z.string(),
  route: z.string(),
  vehicleKey: z.string().optional().describe('The truck\'s key in the live GPS feed (New Taipei, Taichung); matches `key` from get_live_trucks'),
  arrivalTime: z.string().describe('Truck arrival, HH:MM (Asia/Taipei)'),
  departureTime: z.string().describe('Truck departure, HH:MM (Asia/Taipei)'),
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number().optional(),
  schedule: z
    .record(z.string(), z.array(z.number().int().min(1).max(7)))
    .optional()
    .describe('Weekdays served per collection type (garbage/recycling/foodscraps), ISO: Mon=1 .. Sun=7. Absent when the city publishes no weekly schedule (Taipei, Kaohsiung).'),
  servesToday: z.boolean().optional().describe('Any collection type served today (Asia/Taipei). Absent when no schedule is published.'),
});

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok<T extends Record<string, unknown>>(data: T, summary: string) {
  return {
    content: [{ type: 'text' as const, text: `${summary}\n${JSON.stringify(data)}` }],
    structuredContent: data,
  };
}

function fail(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

export function registerTools(server: McpServer): void {
  server.registerTool(
    'list_cities',
    {
      title: 'List supported cities',
      description: 'List the cities with garbage-truck collection data, with their ids and bounding boxes.',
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
      return ok({ cities }, `${cities.length} supported cities.`);
    },
  );

  server.registerTool(
    'find_nearby_points',
    {
      title: 'Find nearby collection points',
      description:
        'Find garbage-truck stops near a coordinate in Taipei, New Taipei, Keelung, Taoyuan, Hsinchu City, Taichung, Kaohsiung, Changhua or Yunlin, nearest first, with arrival times. Searches every city whose area overlaps the radius unless `city` is given.',
      inputSchema: z.object({
        lat: z.number().min(21).max(26).describe('Latitude (WGS84)'),
        lng: z.number().min(118).max(123).describe('Longitude (WGS84)'),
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
        return ok({ points }, `${points.length} collection point(s) within ${radiusMeters} m.`);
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
        'Search one city\'s stops by district, village, location or route text (Traditional Chinese). All space-separated terms must match, e.g. "大安區 安和路".',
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
        return ok({ points }, `${points.length} match(es) in ${city}.`);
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
        'Get one collection point by id (from find_nearby_points or search_points) plus every stop on the same route in arrival order.',
      inputSchema: z.object({ pointId: z.string().min(1).max(200) }),
      outputSchema: z.object({ point: pointSchema, routeStops: z.array(pointSchema) }),
      annotations: readOnly,
    },
    async ({ pointId }) => {
      const city = cityOfPointId(pointId);
      if (!city) return fail(`Unrecognised point id "${pointId}". Ids come from find_nearby_points or search_points.`);
      try {
        const all = await loadCity(city);
        const point = all.find(p => p.id === pointId);
        if (!point) return fail(`No collection point with id "${pointId}".`);
        const stops: PointDto[] = routeStops(all, point);
        return ok({ point: toDto(point), routeStops: stops }, `Route ${point.route} has ${stops.length} stop(s).`);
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
        'Where garbage and recycling trucks are right now, from the city\'s official GPS feed (New Taipei: every ~2 min; Taichung: every few minutes). ' +
        'Only trucks that reported in the last 10 minutes are listed; outside collection hours the list is short or empty. ' +
        'Match a truck to its stops by `key` = a stop\'s `vehicleKey`. Taipei, Keelung, Taoyuan, Hsinchu City, Kaohsiung, Changhua and Yunlin do not have a live feed here yet; use get_schedule for their timetables.',
      inputSchema: z.object({
        city: z.enum(LIVE_CITIES).describe('new-taipei or taichung'),
        lat: z.number().min(21).max(26).optional().describe('With lng: list trucks nearest this point first'),
        lng: z.number().min(118).max(123).optional(),
        radiusMeters: z.number().int().min(100).max(10000).default(3000).describe('With lat/lng: only trucks within this distance'),
        limit: z.number().int().min(1).max(100).default(20),
      }),
      outputSchema: z.object({
        city: z.string(),
        fetchedAt: z.string(),
        source: z.string().describe('Open-data listing (政府資料開放授權條款 v1)'),
        trucks: z.array(
          z.object({
            car: z.string().describe('Licence plate'),
            key: z.string().describe('Matches a stop\'s vehicleKey'),
            latitude: z.number(),
            longitude: z.number(),
            time: z.string().describe('When the truck reported, ISO 8601 (+08:00)'),
            location: z.string().optional().describe('Address resolved by the city\'s system'),
            distanceMeters: z.number().optional(),
          }),
        ),
      }),
      annotations: { ...readOnly, idempotentHint: false },
    },
    async ({ city, lat, lng, radiusMeters, limit }) => {
      try {
        const feed = await cachedFeed(city);
        const near = lat !== undefined && lng !== undefined;
        let trucks = feed.trucks.map(({ lng: tLng, lat: tLat, ...truck }) => ({
          ...truck,
          latitude: tLat,
          longitude: tLng,
          ...(near ? { distanceMeters: Math.round(haversineMeters(lat, lng, tLat, tLng)) } : {}),
        }));
        if (near) trucks = trucks.filter(t => (t.distanceMeters ?? 0) <= radiusMeters).sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
        trucks = trucks.slice(0, limit);
        return ok(
          { city, fetchedAt: feed.fetchedAt, source: LIVE_SOURCES[city].dataset, trucks },
          `${trucks.length} truck(s) reporting${near ? ` within ${radiusMeters} m` : ''} in ${city}.`,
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
        'Find public trash cans (pedestrian street bins, 行人專用清潔箱) near a coordinate, nearest first. Taipei only for now (no other city publishes bin locations). ' +
        '`street` bins are kerbside bins placed by the EPA, at exact positions; `venue` entries are MRT stations, parks and malls that run their own bins, with `binCount` and an approximate position. ' +
        'These bins are for small litter only: household waste is banned (fines up to NT$6,000), so for household garbage use find_nearby_points instead. Each result has a `mapUrl` to show the user.',
      inputSchema: z.object({
        lat: z.number().min(21).max(26).describe('Latitude (WGS84)'),
        lng: z.number().min(118).max(123).describe('Longitude (WGS84)'),
        radiusMeters: z.number().int().min(50).max(2000).default(500),
        limit: z.number().int().min(1).max(20).default(5),
        kind: z.enum(['street', 'venue']).optional().describe('Only kerbside bins (street) or only venues (venue)'),
      }),
      outputSchema: z.object({
        coverage: z.string().describe('Where bin data exists'),
        source: z.string().describe('Open-data listing (政府資料開放授權條款 v1)'),
        bins: z.array(
          z.object({
            kind: z.enum(['street', 'venue']),
            district: z.string(),
            address: z.string(),
            latitude: z.number(),
            longitude: z.number(),
            distanceMeters: z.number(),
            binCount: z.number().optional().describe('Venues only: bins at the venue'),
            mapUrl: z.string().describe('Interactive map centred on the bin, bin layer on'),
          }),
        ),
      }),
      annotations: readOnly,
    },
    async ({ lat, lng, radiusMeters, limit, kind }) => {
      const meta = { coverage: 'Taipei City', source: 'https://data.gov.tw/dataset/121355' };
      if (!inBinCoverage(lat, lng)) {
        return ok({ ...meta, bins: [] }, 'No street-bin data here: only Taipei City publishes public trash can locations so far.');
      }
      try {
        const bins = findNearbyBins(await loadStreetBins(), lat, lng, radiusMeters, limit, kind);
        return ok({ ...meta, bins }, `${bins.length} trash can location(s) within ${radiusMeters} m.`);
      } catch (error) {
        return fail(`Could not load street-bin data: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );
}
