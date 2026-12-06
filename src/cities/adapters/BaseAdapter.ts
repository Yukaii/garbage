import type { UnifiedTrashCollectionPoint } from '../../types';
import { ensureUniqueIds } from '../pointId';

/**
 * City boundary definition for viewport-based loading
 */
export interface CityBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

let dataBaseUrl = '';

/**
 * Prefix for root-relative data URLs (e.g. '/trash-collection-points.json').
 * Empty in the browser (same origin); set to the site origin when running
 * server-side, e.g. in the MCP server.
 */
export function setDataBaseUrl(baseUrl: string): void {
  dataBaseUrl = baseUrl.replace(/\/$/, '');
}

export interface FetchOptions {
  /**
   * Return every weekday's schedule instead of only today's stops.
   * Adapters whose data is split per weekday (Taichung) filter to the current
   * weekday by default, which is what the map wants; server-side callers want it all.
   */
  allDays?: boolean;
}

/**
 * Abstract base class for city data adapters
 *
 * Each city implements this adapter to handle its specific data format
 * and transforms it into the unified format used by the app.
 *
 * @template TSource - The raw data type from the city's API
 */
export abstract class CityDataAdapter<TSource = any> {
  /** Unique identifier for this city */
  abstract readonly cityId: string;

  /** Display name in Traditional Chinese */
  abstract readonly displayName: string;

  /** URL to fetch data from (can be static file or API endpoint) */
  abstract readonly dataUrl: string;

  /** Geographic boundaries for viewport-based loading */
  abstract readonly bounds: CityBounds;

  /** Data type: 'static' for pre-fetched JSON, 'realtime' for live API */
  abstract readonly dataType: 'static' | 'realtime';

  /**
   * Fetch raw data from the source
   * Override this to handle different API structures
   */
  abstract fetchRawData(): Promise<TSource[]>;

  /**
   * Map a single source record to unified format
   * This is where city-specific field mapping happens
   */
  abstract mapToUnified(source: TSource): UnifiedTrashCollectionPoint;

  /**
   * Optional: Preprocess raw API response before mapping
   * Use this for unwrapping API responses, filtering invalid data, etc.
   */
  preprocessData(raw: any): TSource[] {
    return raw as TSource[];
  }

  /**
   * Optional: Post-process unified data after mapping
   * Use this for sorting, filtering, or enriching data
   */
  postprocessData(unified: UnifiedTrashCollectionPoint[], _options: FetchOptions = {}): UnifiedTrashCollectionPoint[] {
    return unified;
  }

  /**
   * Main public method: Fetch and transform data to unified format
   */
  async fetchData(options: FetchOptions = {}): Promise<UnifiedTrashCollectionPoint[]> {
    try {
      const rawData = await this.fetchRawData();
      const mapped = rawData.map(item => this.mapToUnified(item));
      return ensureUniqueIds(this.postprocessData(mapped, options));
    } catch (error) {
      console.error(`Error fetching data for ${this.displayName}:`, error);
      throw error;
    }
  }

  /**
   * Helper: Standard fetch implementation for JSON endpoints
   */
  protected async fetchJson<T = any>(url: string): Promise<T> {
    const response = await fetch(url.startsWith('/') ? dataBaseUrl + url : url, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }
}
