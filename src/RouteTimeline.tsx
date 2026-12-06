import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Route, Star, Truck, X } from 'lucide-react';
import type { UnifiedTrashCollectionPoint } from './types';
import { formatTime, getTimeDifferenceInMinutes, type truckStop } from './api';
import { type Messages, useI18n } from './i18n';
import { useStopText } from './i18n/stopTranslations';
import type { City } from './cities/cityRegistry';

export type TruckStop = NonNullable<ReturnType<typeof truckStop>>;

/** "前往第 11 站 · 約 10 分", "在第 10 站", "16:30 發車", "已收完 21 站" (in the current language). */
export function truckSummary(
  stops: UnifiedTrashCollectionPoint[],
  truck: TruckStop,
  currentMinutes: number,
  t: Messages,
  stopName: (point: UnifiedTrashCollectionPoint) => string = point => point.village,
): string {
  const target = stops[truck.index];
  if (truck.status === 'before') return t.route.departsAt(formatTime(stops[0].arrivalTime));
  if (truck.status === 'after') return t.route.finished(stops.length);
  if (truck.atStop) return t.route.atStop(truck.index + 1, stopName(target));
  const minutes = Math.max(1, getTimeDifferenceInMinutes(target.arrivalTime, currentMinutes));
  return t.route.headingTo(truck.index + 1, minutes);
}

/** Whether the truck has already left this stop today. */
export function isStopPassed(index: number, truck: TruckStop | null): boolean {
  if (!truck) return false;
  if (truck.status === 'after') return true;
  return index < truck.index;
}

interface RouteTimelineProps {
  /** The route's stops in driving order. */
  stops: UnifiedTrashCollectionPoint[];
  /** Where the truck is; null when the route isn't collected today. */
  truck: TruckStop | null;
  /** Shown instead of the truck line when the route isn't collected today. */
  offDayText?: string;
  /** Whether the truck's position is a live GPS fix or a timetable estimate. */
  truckSource?: 'live' | 'estimate';
  /** Replaces the timetable's truck line (live GPS describes the truck itself). */
  summaryOverride?: string;
  /** Where the position comes from: the GPS source and age, or that it's an estimate. */
  truckNote?: string;
  currentMinutes: number;
  starredPointIds: string[];
  isDesktop: boolean;
  onClose: () => void;
  onStopClick: (point: UnifiedTrashCollectionPoint) => void;
  /** Mobile: reports the bottom sheet's height so map controls can sit above it. */
  onSheetHeightChange?: (height: number) => void;
}

const TRUCK_GREEN = '#16a34a';

export default function RouteTimeline({
  stops,
  truck,
  offDayText,
  truckSource = 'estimate',
  summaryOverride,
  truckNote,
  currentMinutes,
  starredPointIds,
  isDesktop,
  onClose,
  onStopClick,
  onSheetHeightChange,
}: RouteTimelineProps) {
  const { t, locale } = useI18n();
  const stopText = useStopText(stops[0] ? [stops[0].source as City] : [], locale);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hidePassed, setHidePassed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const first = stops[0];
  const last = stops[stops.length - 1];
  const truckIndex = truck?.index ?? 0;
  const progress = !truck ? 0 : truck.status === 'after' ? 1 : truck.status === 'before' ? 0 : truckIndex / Math.max(1, stops.length - 1);
  const isLive = truckSource === 'live';
  const summary =
    summaryOverride ??
    (truck ? truckSummary(stops, truck, currentMinutes, t, point => stopText.name(point).text) : (offDayText ?? t.route.offToday));
  const isMoving = isLive || truck?.status === 'active';

  // Open the list where the truck is, not at stop 1
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-centre when the route, layout or expansion changes, not every minute
  useEffect(() => {
    const list = listRef.current;
    const row = focusRef.current;
    if (!list || !row) return;
    list.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - 8);
  }, [first?.id, isDesktop, isExpanded, hidePassed]);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || !onSheetHeightChange) return;
    const observer = new ResizeObserver(() => onSheetHeightChange(sheet.offsetHeight));
    observer.observe(sheet);
    return () => {
      observer.disconnect();
      onSheetHeightChange(0);
    };
  }, [onSheetHeightChange]);

  if (!first) return null;

  const header = (
    <div className="px-3.5 pt-3 pb-3">
      <div className="flex items-start gap-2">
        <Route className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-sm leading-tight font-semibold text-neutral-900 dark:text-neutral-100">{stopText.field(first, 'routes', first.route).text}</h3>
          <p className="m-0 mt-0.5 truncate text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
            {t.route.summary(stopText.field(first, 'districts', first.district).text, stops.length, formatTime(first.arrivalTime), formatTime(last.departureTime))}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mt-0.5 -mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          aria-label={t.route.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        <span
          className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: isMoving ? TRUCK_GREEN : '#737373' }}
        >
          <Truck className="h-2.5 w-2.5" aria-hidden="true" />
        </span>
        <span className={`truncate font-medium ${isMoving ? 'text-green-700 dark:text-green-400' : 'text-neutral-600 dark:text-neutral-300'}`}>
          {summary}
        </span>
        {isMoving && (
          <span
            className={`ml-auto shrink-0 rounded-full px-1.5 py-px text-[10px] font-semibold ${
              isLive
                ? 'bg-green-600 text-white'
                : 'border border-dashed border-green-600/70 text-green-700 dark:text-green-400'
            }`}
          >
            {isLive ? t.live.gps : t.live.estimate}
          </span>
        )}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div className="h-full rounded-full bg-sky-500 transition-[width] duration-700" style={{ width: `${progress * 100}%` }} />
      </div>
      {isMoving && truckNote && <p className="m-0 mt-1.5 text-[10px] leading-snug text-neutral-500 dark:text-neutral-400">{truckNote}</p>}
    </div>
  );

  const truckRow = (key: string, isFocus = false) => (
    <div key={key} ref={isFocus ? focusRef : undefined} className="relative grid grid-cols-[22px_1fr] items-center gap-2.5 py-1.5">
      <span
        className="relative z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full text-white shadow-[0_0_0_4px_rgba(34,197,94,0.25)]"
        style={{ backgroundColor: TRUCK_GREEN }}
      >
        <Truck className="h-3 w-3" aria-hidden="true" />
      </span>
      <span className="text-[11px] font-semibold text-green-700 dark:text-green-400">{t.route.truckRow(summary)}</span>
    </div>
  );

  const rows: ReactNode[] = [];
  let focusAssigned = false;
  // Mobile peek: just the truck and the two stops ahead of it
  const peekStart = truck?.status === 'after' ? Math.max(0, stops.length - 2) : truckIndex;
  const visible = stops
    .map((stop, index) => ({ stop, index }))
    .filter(({ index }) => {
      if (!isDesktop && !isExpanded) return index >= peekStart && index < peekStart + 2;
      return !(hidePassed && isStopPassed(index, truck));
    });

  for (const { stop, index } of visible) {
    const passed = isStopPassed(index, truck);
    const isTruckHere = truck?.status === 'active' && truck.atStop && index === truckIndex;
    const isNext = truck?.status === 'active' && !truck.atStop && index === truckIndex;
    const isStarred = starredPointIds.includes(stop.id);
    const isFocus = !focusAssigned && (index >= truckIndex || truck?.status === 'after');

    const hasTruckRow = Boolean(truck) && (isNext || (truck?.status === 'before' && index === 0));
    if (hasTruckRow) rows.push(truckRow(`truck-${index}`, isFocus));

    rows.push(
      <div key={stop.id} ref={isFocus && !hasTruckRow ? focusRef : undefined}>
        <button
          type="button"
          onClick={() => {
            // The expanded sheet would cover the stop the map flies to
            if (!isDesktop) setIsExpanded(false);
            onStopClick(stop);
          }}
          className={`relative grid w-full cursor-pointer grid-cols-[22px_1fr_auto] items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors outline-none hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:hover:bg-neutral-800 ${
            isStarred ? 'bg-amber-50 dark:bg-amber-500/10' : ''
          } ${isTruckHere ? 'bg-green-50 dark:bg-green-500/10' : ''}`}
        >
          <span
            className={`relative z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
              isTruckHere
                ? 'bg-green-600 text-white'
                : passed
                  ? 'bg-neutral-200 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-500'
                  : isNext
                    ? 'bg-amber-500 text-neutral-950'
                    : 'border border-neutral-300 bg-white text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-200'
            }`}
          >
            {index + 1}
          </span>
          <span className={`min-w-0 ${passed ? 'opacity-55' : ''}`}>
            <span className="flex items-center gap-1 text-[13px] leading-tight font-semibold text-neutral-900 dark:text-neutral-100">
              <span className="truncate">{stopText.name(stop).text}</span>
              {isStarred && <Star className="h-3 w-3 shrink-0 text-amber-500" fill="currentColor" aria-label={t.route.starred} />}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-neutral-500 dark:text-neutral-400">{stopText.field(stop, 'locations', stop.location).text}</span>
          </span>
          <span className={`text-right tabular-nums ${passed ? 'opacity-55' : ''}`}>
            <span className="block text-xs font-semibold text-neutral-900 dark:text-neutral-100">{formatTime(stop.arrivalTime)}</span>
            {isTruckHere && <span className="block text-[10px] font-semibold text-green-700 dark:text-green-400">{t.route.collecting}</span>}
            {isNext && (
              <span className="block text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                {t.route.minutesAway(Math.max(1, getTimeDifferenceInMinutes(stop.arrivalTime, currentMinutes)))}
              </span>
            )}
          </span>
        </button>
      </div>,
    );
    if (isFocus) focusAssigned = true;
  }
  if (truck?.status === 'after' && (isDesktop || isExpanded)) rows.push(truckRow('truck-done'));

  const listHeader = (
    <div className="flex items-center justify-between px-3.5 pt-1 pb-1.5">
      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
        {t.route.stopsTitle} <span className="font-normal text-neutral-500 tabular-nums dark:text-neutral-400">{stops.length}</span>
      </span>
      {(isDesktop || isExpanded) && truck && truck.index > 0 && (
        <button
          type="button"
          onClick={() => setHidePassed(!hidePassed)}
          aria-pressed={hidePassed}
          className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
            hidePassed
              ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900'
              : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
          }`}
        >
          {t.route.hidePassed}
        </button>
      )}
    </div>
  );

  const list = (
    <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-[calc(0.5rem+var(--safe-bottom))] md:pb-2">
      {rows}
    </div>
  );

  const panel = 'border border-neutral-200 bg-white/95 shadow-xl backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95';

  if (isDesktop) {
    return (
      <div className={`absolute top-3 left-14 z-10 flex max-h-[calc(100%-24px)] w-80 flex-col overflow-hidden rounded-xl ${panel}`}>
        {header}
        <div className="flex min-h-0 flex-1 flex-col border-t border-neutral-200/80 pt-2 dark:border-neutral-800/80">
          {listHeader}
          {list}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={`absolute top-3 right-14 left-14 z-10 overflow-hidden rounded-xl ${panel}`}>{header}</div>
      <div
        ref={sheetRef}
        className={`absolute right-0 bottom-0 left-0 z-20 flex flex-col rounded-t-2xl border-x-0 border-b-0 ${panel} ${isExpanded ? 'h-[55%]' : ''}`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? t.route.collapse : t.route.expandAll}
          className="flex w-full cursor-pointer flex-col items-center pt-2 pb-1"
        >
          <span className="h-1 w-9 rounded-full bg-neutral-300 dark:bg-neutral-700" />
        </button>
        <div className="flex items-center justify-between pr-3.5">
          <div className="flex-1">{listHeader}</div>
          {!isExpanded && (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="flex cursor-pointer items-center gap-0.5 text-[11px] text-neutral-500 dark:text-neutral-400"
            >
              {t.route.allStops(stops.length)} <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {isExpanded && (
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="ml-2 flex cursor-pointer items-center text-neutral-500 dark:text-neutral-400"
              aria-label={t.route.collapse}
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {list}
      </div>
    </>
  );
}
