import type { ReactNode } from 'react';
import type { UnifiedTrashCollectionPoint } from './types';
import { formatTime, getPointStatus, getTimeDifferenceInMinutes, type PointStatus } from './api';
import { nextServiceDay } from './cities/schedule';
import type { TaipeiClock } from './utils/taipeiTime';
import { useI18n } from './i18n';

export const STATUS_COLORS: Record<PointStatus, string> = {
  active: '#22c55e',
  upcoming: '#eab308',
  past: '#a3a3a3',
  off: '#a3a3a3',
};

/** Coloured dot plus status label; the dot pulses while the truck is at the stop. */
export function StatusLabel({ status }: { status: PointStatus }) {
  const { t } = useI18n();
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
      <span>{t.status[status]}</span>
    </span>
  );
}

const SIZES = {
  lg: { digits: 'text-[28px]', unit: 'ml-0.5 text-sm', gap: 'mr-1.5', suffix: 'text-sm', text: 'text-xl' },
  sm: { digits: 'text-lg', unit: 'ml-0.5 text-xs', gap: 'mr-1', suffix: 'text-xs', text: 'text-sm' },
};

/** "2小時 17分 後抵達" / "Arrives in 2h 17min": units and wording set smaller than the digits. */
function Countdown({ minutes, kind, size }: { minutes: number; kind: 'arrive' | 'leave'; size: keyof typeof SIZES }) {
  const { t } = useI18n();
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const unit = `${SIZES[size].unit} font-semibold`;
  const words = `${SIZES[size].suffix} font-medium text-neutral-500 dark:text-neutral-400`;
  const { before, after } = t.countdown[kind];
  return (
    <span>
      {before && <span className={`${words} ${SIZES[size].gap}`}>{before}</span>}
      {hours > 0 && (
        <>
          {hours}
          <span className={`${unit} ${SIZES[size].gap}`}>{t.countdown.hour}</span>
        </>
      )}
      {(mins > 0 || hours === 0) && (
        <>
          {mins}
          <span className={unit}>{t.countdown.minute}</span>
        </>
      )}
      {after && <span className={`${words} ml-1`}>{after}</span>}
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
  const { t } = useI18n();
  const status = getPointStatus(point, clock);
  const sizes = SIZES[size];
  const muted = `${sizes.text} text-neutral-600 dark:text-neutral-300`;

  let content: ReactNode;
  if (status === 'upcoming') {
    content = <Countdown minutes={getTimeDifferenceInMinutes(point.arrivalTime, clock.minutes)} kind="arrive" size={size} />;
  } else if (status === 'active') {
    const left = getTimeDifferenceInMinutes(point.departureTime, clock.minutes);
    content = left > 0 ? <Countdown minutes={left} kind="leave" size={size} /> : <span className={sizes.text}>{t.countdown.leavingNow}</span>;
  } else {
    // Stops without a weekly schedule (Taichung's today-only data) have no next day to show
    const nextDay = nextServiceDay(point.schedule, clock.weekday);
    content = (
      <span className={muted}>
        {nextDay ? (
          <>
            {t.countdown.next(t.weekday(nextDay))} <span className="tabular-nums">{formatTime(point.arrivalTime)}</span>
          </>
        ) : status === 'past' ? (
          t.countdown.leftToday
        ) : (
          t.countdown.noServiceToday
        )}
      </span>
    );
  }

  return <div className={`${sizes.digits} leading-none font-bold tracking-tight tabular-nums`}>{content}</div>;
}
