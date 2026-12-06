import { CalendarPlus, Download } from 'lucide-react';
import type { UnifiedTrashCollectionPoint } from './types';
import { formatList, useI18n } from './i18n';
import type { StopText } from './i18n/stopTranslations';
import {
  buildCalendarEvent,
  downloadIcs,
  googleCalendarUrl,
  ICS_ALARM_MINUTES,
  scheduleByType,
} from './utils/calendar';
import { track } from './utils/analytics';

const iconButtonClass =
  'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-neutral-400';

/** The stop card's calendar button; the options open in `AddToCalendarPanel` below the action row. */
export function AddToCalendarButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`${iconButtonClass} ${
        open
          ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/70 dark:bg-sky-950/50 dark:text-sky-300'
          : 'border-neutral-200 bg-transparent text-neutral-600 hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-50'
      }`}
      title={t.calendar.add}
      aria-label={t.calendar.add}
      aria-expanded={open}
    >
      <CalendarPlus className="h-4 w-4" />
    </button>
  );
}

interface PanelProps {
  point: UnifiedTrashCollectionPoint;
  /** Stop text in the visitor's language (from `useStopText`). */
  locationText: StopText;
  routeText: StopText;
  onDownloaded: () => void;
}

/** Google Calendar link and .ics download for the stop's weekly collection times. */
export function AddToCalendarPanel({ point, locationText, routeText, onDownloaded }: PanelProps) {
  const { t, locale } = useI18n();

  const describe = () => {
    const lines = scheduleByType(point.schedule).map(([type, days]) =>
      t.calendar.scheduleLine(t.collectionTypes[type], formatList(days.map(t.weekday), locale)),
    );
    if (point.route) lines.push(t.calendar.route(routeText.text));
    lines.push('', t.calendar.holidayNote);
    return lines.join('\n');
  };

  const event = () =>
    buildCalendarEvent(
      point,
      { title: t.calendar.eventTitle(locationText.text), description: describe() },
      `${window.location.origin}/?point=${encodeURIComponent(point.id)}`,
    );

  // Rebuilt each render, so the first occurrence follows the current day
  const google = event();
  const googleHref = google ? googleCalendarUrl(google) : 'https://calendar.google.com/';

  const optionClass =
    'flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-transparent px-3 text-xs font-medium text-neutral-800 no-underline transition-colors outline-none hover:border-neutral-300 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:border-neutral-700 dark:text-neutral-100 dark:hover:border-neutral-600 dark:hover:bg-neutral-800';

  return (
    <div className="mt-2.5 rounded-lg bg-neutral-100 p-2.5 dark:bg-neutral-800/70">
      <div className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">{t.calendar.menuTitle}</div>
      <div className="mt-2 flex flex-col gap-1.5">
        <a
          href={googleHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('add_to_calendar', { method: 'google', city: point.source })}
          className={optionClass}
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          {t.calendar.google}
        </a>
        <button
          type="button"
          onClick={() => {
            const built = event();
            if (!built) return;
            downloadIcs(built, `garbage-truck-${point.id}.ics`);
            track('add_to_calendar', { method: 'ics', city: point.source });
            onDownloaded();
          }}
          className={optionClass}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t.calendar.ics}
        </button>
      </div>
      <p className="m-0 mt-2 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">{t.calendar.hint(ICS_ALARM_MINUTES)}</p>
    </div>
  );
}
