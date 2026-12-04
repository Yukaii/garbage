import type { ReactNode } from 'react';
import type { UnifiedTrashCollectionPoint } from './types';
import { formatTime, getPointStatus, getTimeDifferenceInMinutes, type PointStatus } from './api';
import { nextServiceDay } from './cities/schedule';
import { weekdayLabel, type TaipeiClock } from './utils/taipeiTime';

export const STATUS_COLORS: Record<PointStatus, string> = {
  active: '#22c55e',
  upcoming: '#eab308',
  past: '#a3a3a3',
  off: '#a3a3a3',
};

export const STATUS_TEXT: Record<PointStatus, string> = {
  active: '收運中',
  upcoming: '即將抵達',
  past: '已結束',
  off: '今日停收',
};

/** Coloured dot plus status label; the dot pulses while the truck is at the stop. */
export function StatusLabel({ status }: { status: PointStatus }) {
  const color = STATUS_COLORS[status];
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color }}>
      <span className="relative flex h-2 w-2 shrink-0">
        {status === 'active' && (
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none"
            style={{ backgroundColor: color }}
          />
        )}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      </span>
      <span>{STATUS_TEXT[status]}</span>
    </span>
  );
}

const SIZES = {
  lg: { digits: 'text-[28px]', unit: 'ml-0.5 mr-1.5 text-sm', suffix: 'text-sm', text: 'text-xl' },
  sm: { digits: 'text-lg', unit: 'ml-0.5 mr-1 text-xs', suffix: 'text-xs', text: 'text-sm' },
};

/** "2 小時 17 分 後抵達", units set smaller than the digits. */
function Countdown({ minutes, suffix, size }: { minutes: number; suffix: string; size: keyof typeof SIZES }) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const unit = `${SIZES[size].unit} font-semibold`;
  return (
    <span>
      {hours > 0 && (
        <>
          {hours}
          <span className={unit}>小時</span>
        </>
      )}
      {(mins > 0 || hours === 0) && (
        <>
          {mins}
          <span className={unit}>分</span>
        </>
      )}
      <span className={`${SIZES[size].suffix} font-medium text-neutral-500 dark:text-neutral-400`}>{suffix}</span>
    </span>
  );
}

/**
 * The one line people check first: time until the truck arrives (or leaves, while it's here),
 * or the next collection day once today is done or off.
 */
export function StopHeadline({
  point,
  clock,
  size = 'lg',
}: {
  point: UnifiedTrashCollectionPoint;
  clock: TaipeiClock;
  size?: keyof typeof SIZES;
}) {
  const status = getPointStatus(point, clock);
  const sizes = SIZES[size];
  const muted = `${sizes.text} text-neutral-600 dark:text-neutral-300`;

  let content: ReactNode;
  if (status === 'upcoming') {
    content = <Countdown minutes={getTimeDifferenceInMinutes(point.arrivalTime, clock.minutes)} suffix="後抵達" size={size} />;
  } else if (status === 'active') {
    const left = getTimeDifferenceInMinutes(point.departureTime, clock.minutes);
    content = left > 0 ? <Countdown minutes={left} suffix="後離開" size={size} /> : <span className={sizes.text}>即將離開</span>;
  } else {
    // Stops without a weekly schedule (Taichung's today-only data) have no next day to show
    const nextDay = nextServiceDay(point.schedule, clock.weekday);
    content = (
      <span className={muted}>
        {nextDay ? (
          <>
            下次 {weekdayLabel(nextDay)} <span className="tabular-nums">{formatTime(point.arrivalTime)}</span>
          </>
        ) : status === 'past' ? (
          '今日已離開'
        ) : (
          '今日不收運'
        )}
      </span>
    );
  }

  return <div className={`${sizes.digits} leading-none font-bold tracking-tight tabular-nums`}>{content}</div>;
}
