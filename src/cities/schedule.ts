import type { CollectionSchedule, CollectionType, UnifiedTrashCollectionPoint } from '../types';

/**
 * Citywide collection days for cities whose open data has no per-stop weekdays.
 * Taipei: no garbage, recycling or food-scrap collection on Wednesday and Sunday
 * (Department of Environmental Protection route page, garbage.gov.taipei/epb/iframe/trash.aspx).
 * Kaohsiung: also Wednesday and Sunday off; widely reported, though no current official notice was found.
 */
export const MON_TUE_THU_FRI_SAT = [1, 2, 4, 5, 6];

export const COLLECTION_TYPE_LABELS: Record<CollectionType, string> = {
  garbage: '一般垃圾',
  recycling: '資源回收',
  foodscraps: '廚餘',
};

/** ISO weekdays from a compact string written by scripts/data/publish.ts: "1245" → [1, 2, 4, 5]. */
export function parseCompactDays(compact: string): number[] {
  return [...compact].map(Number).filter(day => day >= 1 && day <= 7);
}

/**
 * Whether the stop is served on this ISO weekday. Stops without a schedule (Taichung's
 * map data, already filtered to today) count as served.
 */
export function servesOn(point: Pick<UnifiedTrashCollectionPoint, 'schedule'>, weekday: number): boolean {
  if (!point.schedule) return true;
  return Object.values(point.schedule).some(days => days?.includes(weekday));
}

/** Collection types served on this weekday, e.g. ['garbage', 'recycling']. */
export function typesOn(schedule: CollectionSchedule | undefined, weekday: number): CollectionType[] {
  if (!schedule) return [];
  return (Object.entries(schedule) as [CollectionType, number[]][])
    .filter(([, days]) => days.includes(weekday))
    .map(([type]) => type);
}

/** The next weekday after `weekday` the stop is served, or null if it has no service days. */
export function nextServiceDay(schedule: CollectionSchedule | undefined, weekday: number): number | null {
  if (!schedule) return null;
  const days = new Set(Object.values(schedule).flat());
  for (let offset = 1; offset <= 7; offset++) {
    const day = ((weekday - 1 + offset) % 7) + 1;
    if (days.has(day)) return day;
  }
  return null;
}

const ALL_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export interface WeekdayCoverage {
  /** Number of stops that carry an explicit weekly schedule. */
  scheduledCount: number;
  /** Stops served on each ISO weekday (1=Mon .. 7=Sun). */
  counts: Record<number, number>;
  /** ISO weekdays with >= 10% of scheduled stops active. */
  activeDays: number[];
  /** ISO weekdays with > 0 and < 10% of scheduled stops active (e.g. a few fixed stations). */
  sparseDays: number[];
  /** ISO weekdays with 0 scheduled stops active. */
  offDays: number[];
  /** True when every scheduled stop serves on the exact same set of weekdays. */
  uniform: boolean;
}

/**
 * Summarize which weekdays a set of stops (a city or district) is collected on.
 * Used by static schedule pages to state rest days directly from the data.
 */
export function summarizeWeekdayCoverage(
  points: ReadonlyArray<Pick<UnifiedTrashCollectionPoint, 'schedule'>>,
): WeekdayCoverage {
  const scheduled = points.filter(point => point.schedule && Object.keys(point.schedule).length > 0);
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  for (const point of scheduled) {
    for (const day of ALL_WEEKDAYS) {
      if (servesOn(point, day)) counts[day] += 1;
    }
  }
  const activeDays: number[] = [];
  const sparseDays: number[] = [];
  const offDays: number[] = [];
  if (scheduled.length > 0) {
    for (const day of ALL_WEEKDAYS) {
      if (counts[day] === 0) offDays.push(day);
      else if (counts[day] / scheduled.length < 0.1) sparseDays.push(day);
      else activeDays.push(day);
    }
  }
  const uniform =
    scheduled.length > 0 &&
    sparseDays.length === 0 &&
    activeDays.every(day => counts[day] === scheduled.length);
  return { scheduledCount: scheduled.length, counts, activeDays, sparseDays, offDays, uniform };
}
