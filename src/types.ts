// Taipei City data structure (data.taipei)
export interface TaipeiTrashCollectionPoint {
  _id: number;
  _importdate: {
    date: string;
    timezone_type: number;
    timezone: string;
  };
  行政區: string; // District
  里別: string; // Village
  分隊: string; // Squad
  局編: string; // Bureau ID
  車號: string; // Vehicle Number
  路線: string; // Route
  車次: string; // Trip
  抵達時間: string; // Arrival Time (format: HHMM)
  離開時間: string; // Departure Time (format: HHMM)
  地點: string; // Location
  經度: string; // Longitude
  緯度: string; // Latitude
}

export interface TaipeiApiResponse {
  result: {
    limit: number;
    offset: number;
    count: number;
    sort: string;
    results: TaipeiTrashCollectionPoint[];
  };
}

// New Taipei City data structure (data.ntpc.gov.tw)
export interface NewTaipeiTrashCollectionPoint {
  city: string; // District
  lineid: string; // Line ID
  linename: string; // Line name
  rank: string; // Rank in route
  name: string; // Location name
  village: string; // Village
  longitude: string;
  latitude: string;
  time: string; // Time in HH:MM format
  memo: string;
  // Compact ISO weekdays (Mon=1 .. Sun=7) added by trim-data.sh, e.g. "1245"
  garbageDays?: string;
  recyclingDays?: string;
  foodscrapsDays?: string;
  garbagesunday: string;
  garbagemonday: string;
  garbagetuesday: string;
  garbagewednesday: string;
  garbagethursday: string;
  garbagefriday: string;
  garbagesaturday: string;
  recyclingsunday: string;
  recyclingmonday: string;
  recyclingtuesday: string;
  recyclingwednesday: string;
  recyclingthursday: string;
  recyclingfriday: string;
  recyclingsaturday: string;
  foodscrapssunday: string;
  foodscrapsmonday: string;
  foodscrapstuesday: string;
  foodscrapswednesday: string;
  foodscrapsthursday: string;
  foodscrapsfriday: string;
  foodscrapssaturday: string;
}

// Taichung City data structure (merged from schedule + geocoded). Two shapes:
// - data branch: one row per (stop, weekday, type), with `collectionType` + `dayOfWeek`
// - published (scripts/data/publish.ts): one row per truck visit, with compact `garbageDays`/`recyclingDays`
export interface TaichungTrashCollectionPoint {
  area: string; // District (區)
  village: string; // Village (里)
  route: string; // Vehicle license (KEQ-0315)
  location: string; // Location address
  type?: string; // 定點 (fixed point) or 沿街 (street route); not published
  arrivalTime: string; // Start time (HHMM)
  departureTime: string; // End time (HHMM)
  longitude: string;
  latitude: string;
  collectionType?: 'garbage' | 'recycling';
  dayOfWeek?: number; // 1-7 (Monday-Sunday)
  garbageDays?: string; // Compact ISO weekdays, e.g. "135"
  recyclingDays?: string;
}

// Keelung City data structure (green-cycle.klcg.gov.tw / z92.askeycloudapi.com)
export interface KeelungTrashCollectionPoint {
  district: string; // District (行政區, e.g., "暖暖區")
  routeId: string; // Upstream route ID
  route: string; // Route name (includes district, e.g., "1-1暖暖區八堵路185巷95號")
  stopId: string; // Upstream stop ID
  seq: number; // Stop order in route (順序)
  location: string; // Stop name / address
  arrivalTime: string; // HHMM
  departureTime: string; // HHMM
  longitude: string; // WGS84
  latitude: string; // WGS84
  garbageDays?: string; // Compact ISO weekdays, e.g. "12456"
  recyclingDays?: string; // Compact ISO weekdays, e.g. "246"
  foodscrapsDays?: string; // Compact ISO weekdays, e.g. "12456"
}

// Hsinchu City data structure (7966.hccg.gov.tw)
export interface HsinchuTrashCollectionPoint {
  district: string; // District (行政區: 東區 / 北區 / 香山區)
  routeId: string; // Upstream route ID
  route: string; // Route name (e.g., "5-3頂埔牛埔路口(次、下午)")
  pointId: string; // Upstream stop ID
  seq: number; // Stop order in route (順序)
  location: string; // Stop name (pointName)
  arrivalTime: string; // HHMM
  departureTime: string; // HHMM
  longitude: string; // WGS84
  latitude: string; // WGS84
  garbageDays?: string; // Compact ISO weekdays, e.g. "12456" or "7"
  recyclingDays?: string; // Compact ISO weekdays, e.g. "15"
  foodscrapsDays?: string; // Compact ISO weekdays, e.g. "12456"
}

// Taoyuan City data structure (route.tyoem.gov.tw)
export interface TaoyuanTrashCollectionPoint {
  district: string; // District (行政區, e.g., "桃園區")
  village: string; // Village (里別, e.g., "泰山里", may be empty)
  routingId: string; // Upstream route ID (e.g., "lagi2-003_4_1")
  route: string; // Route name (disambiguated with district when generic)
  car?: string; // Garbage truck licence plate (e.g., "721-S5")
  poiId: number; // Upstream stop ID
  seq: number; // Stop order in route (順序)
  location: string; // Stop name / address
  arrivalTime: string; // HHMM
  departureTime: string; // HHMM
  longitude: string; // WGS84
  latitude: string; // WGS84
  garbageDays?: string; // Compact ISO weekdays, e.g. "12456"
  recyclingDays?: string; // Compact ISO weekdays, e.g. "12456"
  foodscrapsDays?: string; // Compact ISO weekdays, e.g. "12456"
}

// HWMS (hwms.moenv.gov.tw) data structure used by Changhua & Yunlin
export interface HwmsTrashCollectionPoint {
  district: string; // Township/city (鄉鎮市區)
  routeSeq: string; // HWMS route code (e.g., "N50020023")
  route: string; // Route name (disambiguated with district when generic)
  seq: number; // Stop order in route (清運序)
  location: string; // Stop name / address (清運點名稱描述)
  arrivalTime: string; // HHMM
  departureTime: string; // HHMM
  longitude: string;
  latitude: string;
  garbageDays?: string; // Compact ISO weekdays, e.g. "12456"
  recyclingDays?: string;
  foodscrapsDays?: string;
}

export type CollectionType = 'garbage' | 'recycling' | 'foodscraps';

/** Weekdays a stop is served, per collection type, as ISO weekdays (Mon=1 .. Sun=7). */
export type CollectionSchedule = Partial<Record<CollectionType, number[]>>;

// Unified data structure for the app
export interface UnifiedTrashCollectionPoint {
  id: string;
  city: string; // City name (台北市/新北市/基隆市/桃園市/新竹市/台中市/高雄市/彰化縣/雲林縣)
  district: string; // District/鄉鎮市區
  village: string; // Village/里 (may be empty for real-time data)
  location: string; // Location name
  route: string; // Route/Line name or ID
  carSeq?: string; // Car sequence (e.g., "第1車") - for Taipei
  team?: string; // Team/Squad name (e.g., "泉州分隊") - for Taipei
  /**
   * Which truck serves the stop, as the city's live GPS feed names it (src/live/feeds.ts):
   * New Taipei's `lineid`, Taichung's normalised plate. Absent where there is no live feed.
   */
  vehicleKey?: string;
  arrivalTime: string; // Format: HHMM for internal use
  departureTime: string; // Format: HHMM for internal use
  longitude: string;
  latitude: string;
  source: 'taipei' | 'new-taipei' | 'keelung' | 'taoyuan' | 'hsinchu' | 'taichung' | 'kaohsiung' | 'changhua' | 'yunlin';
  /** Stop order within the route when the source publishes one (New Taipei's `rank`, Keelung/Taoyuan/Hsinchu/HWMS `seq`). */
  sequence?: number;
  /**
   * Weekly schedule: per stop for New Taipei, Keelung, Taoyuan, Hsinchu, Taichung (all-days mode only), Changhua, and Yunlin;
   * citywide Wed/Sun-off rule for Taipei and Kaohsiung. Absent from Taichung's today-only map data.
   */
  schedule?: CollectionSchedule;
}

// Legacy alias for backward compatibility
export type TrashCollectionPoint = TaipeiTrashCollectionPoint;
export type ApiResponse = TaipeiApiResponse;

// Route visualization types
export interface RouteInfo {
  routeId: string; // Unique route identifier
  routeName: string; // Display name
  city: string; // City name
  district: string; // District
  pointCount: number; // Number of stops
  points: UnifiedTrashCollectionPoint[]; // Ordered stops
  source: 'taipei' | 'new-taipei' | 'keelung' | 'taoyuan' | 'hsinchu' | 'taichung' | 'kaohsiung' | 'changhua' | 'yunlin';
}

// Valhalla route geometry (from data branch routes/)
export interface RouteGeometry {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: {
      type: 'LineString';
      coordinates: [number, number][]; // [lng, lat]
    };
    properties: {
      routeId: string;
      city: string;
      source_file: string;
      distance_km: number;
      duration_min: number | null;
      valhalla_config: string;
      /** Which truck/trip this line is for (Taipei's 第1車…), set by useRouteGeometry. */
      carSeq?: string;
    };
  }>;
}

// Route manifest from data branch
export interface RouteManifest {
  city: string;
  generated_at: string;
  routes: Array<{
    routeId: string;
    file: string;
    distance_km: number;
    duration_min: number | null;
    source_file: string;
  }>;
  route_count: number;
  failed_routes: Array<{
    routeId: string;
    reason: string;
  }>;
  valhalla_config: string;
  notes: string;
}

// Favorites feature state
export interface FavoritesState {
  starredPointIds: string[];
}
