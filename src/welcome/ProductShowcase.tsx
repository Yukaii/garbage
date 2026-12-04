import type { ReactNode } from 'react';
import { ChevronRight, Navigation, Route, Share2, Star, Truck } from 'lucide-react';
import { MESSAGES } from '../i18n';
import type { Locale } from '../i18n/locales';
import type { WelcomeCopy } from './i18n';

/**
 * "What you'll see": the map's stop card and route timeline, drawn with the app's own messages so
 * the demo speaks the visitor's language and can't drift from the real wording. Stop data stays
 * Chinese, as it does in the app. A real 天母-1 evening (Taipei open data), 10 minutes before 20:30.
 */
const ROUTE = '天母-1';
const STOPS = [
  { n: 10, village: '天玉里', location: '天母西路87號前', time: '19:30' },
  { n: 11, village: '東山里', location: '天母轉運站天母國中後門', time: '20:30' },
  { n: 12, village: '天壽里', location: '天母西路20號', time: '21:00' },
  { n: 13, village: '天山里', location: '中山北路7段42號前', time: '21:07' },
] as const;
const MINUTES_AWAY = 10;
const AMBER = '#eab308';

/** Map-like backdrop in the app's street-map colours (the "slate" palette). */
function MapBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--w-border)] bg-[#e8edf1] p-4 shadow-sm sm:p-6 dark:bg-[#18202a]">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 400 400">
        <g className="stroke-white dark:stroke-[#2b3646]" strokeWidth="10" fill="none" strokeLinecap="round">
          <path d="M-20 120 L420 90" />
          <path d="M-20 300 L420 330" />
          <path d="M120 -20 L90 420" />
          <path d="M300 -20 L330 420" />
        </g>
        <path d="M-20 210 C120 190 260 240 420 200" className="stroke-[#b5d0e2] dark:stroke-[#0d2131]" strokeWidth="18" fill="none" />
        <rect x="200" y="20" width="80" height="50" rx="6" className="fill-[#d4e5d2] dark:fill-[#1a2a24]" />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}

function StopCardDemo({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale];
  const { before, after } = t.countdown.arrive;
  return (
    <div className="mx-auto w-full max-w-[290px] overflow-hidden rounded-xl border border-neutral-200 bg-white text-left text-neutral-900 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
      <div className="border-b px-4 pt-3.5 pb-3" style={{ backgroundImage: `linear-gradient(135deg, ${AMBER}38, ${AMBER}0d)`, borderColor: `${AMBER}40` }}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: AMBER }}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: AMBER }} />
          {t.status.upcoming}
        </div>
        <div className="mt-1 text-[28px] leading-none font-bold tracking-tight tabular-nums">
          {before && <span className="mr-1.5 text-sm font-medium text-neutral-500 dark:text-neutral-400">{before}</span>}
          {MINUTES_AWAY}
          <span className="ml-0.5 text-sm font-semibold">{t.countdown.minute}</span>
          {after && <span className="ml-1 text-sm font-medium text-neutral-500 dark:text-neutral-400">{after}</span>}
        </div>
        <div className="mt-1.5 text-xs text-neutral-600 tabular-nums dark:text-neutral-400">{t.stop.arriveLeave('20:30', '20:45')}</div>
      </div>
      <div className="px-4 pt-3 pb-4" lang="zh-Hant-TW">
        <div className="text-[15px] leading-snug font-semibold">士林區 {STOPS[1].village}</div>
        <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">臺北市士林區{STOPS[1].location}</div>
      </div>
      <div className="-mt-1.5 px-4 pb-4">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs dark:border-neutral-700/80">
          <span className="flex min-w-0 items-center gap-1.5">
            <Route className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span className="truncate font-semibold" lang="zh-Hant-TW">{ROUTE}</span>
            <span className="shrink-0 text-neutral-500 tabular-nums dark:text-neutral-400">· {t.stop.position(11, 21)}</span>
          </span>
          <span className="flex shrink-0 items-center text-[11px] text-neutral-500 dark:text-neutral-400">
            {t.stop.viewRoute}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">{t.collectionTypes.garbage}</span>
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">{t.collectionTypes.recycling}</span>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">{t.collectionTypes.foodscraps}</span>
        </div>
        <div className="mt-3.5 flex items-center gap-2" aria-hidden="true">
          <span className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900">
            <Navigation className="h-3.5 w-3.5" />
            {t.stop.navigate}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-white">
            <Star className="h-4 w-4" fill="currentColor" />
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
            <Share2 className="h-4 w-4" />
          </span>
        </div>
      </div>
    </div>
  );
}

function RouteDemo({ locale }: { locale: Locale }) {
  const t = MESSAGES[locale];
  const summary = t.route.headingTo(11, MINUTES_AWAY);
  return (
    <div className="mx-auto w-full max-w-[290px] overflow-hidden rounded-xl border border-neutral-200 bg-white text-left text-neutral-900 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
      <div className="px-3.5 pt-3 pb-3">
        <div className="flex items-start gap-2">
          <Route className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-sm leading-tight font-semibold" lang="zh-Hant-TW">{ROUTE}</div>
            <div className="mt-0.5 truncate text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
              {t.route.summary('士林區', 21, '16:30', '21:58')}
            </div>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
            <Truck className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
          <span className="truncate font-medium text-green-700 dark:text-green-400">{summary}</span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div className="h-full w-1/2 rounded-full bg-sky-500" />
        </div>
      </div>
      <div className="border-t border-neutral-200/80 px-1.5 py-2 dark:border-neutral-800/80">
        {STOPS.map(stop => {
          const passed = stop.n === 10;
          const next = stop.n === 11;
          return (
            <div key={stop.n}>
              {next && (
                <div className="grid grid-cols-[22px_1fr] items-center gap-2.5 px-2 py-1.5">
                  <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-green-600 text-white shadow-[0_0_0_4px_rgba(34,197,94,0.25)]">
                    <Truck className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="truncate text-[11px] font-semibold text-green-700 dark:text-green-400">{t.route.truckRow(summary)}</span>
                </div>
              )}
              <div className={`grid grid-cols-[22px_1fr_auto] items-start gap-2.5 rounded-lg px-2 py-1.5 ${next ? 'bg-amber-50 dark:bg-amber-500/10' : ''}`}>
                <span
                  className={`flex h-[22px] w-[22px] items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                    passed
                      ? 'bg-neutral-200 text-neutral-500 dark:bg-neutral-800'
                      : next
                        ? 'bg-amber-500 text-neutral-950'
                        : 'border border-neutral-300 bg-white text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-200'
                  }`}
                >
                  {stop.n}
                </span>
                <span className={`min-w-0 ${passed ? 'opacity-55' : ''}`} lang="zh-Hant-TW">
                  <span className="flex items-center gap-1 text-[13px] leading-tight font-semibold">
                    {stop.village}
                    {next && <Star className="h-3 w-3 text-amber-500" fill="currentColor" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-neutral-500 dark:text-neutral-400">{stop.location}</span>
                </span>
                <span className={`text-right tabular-nums ${passed ? 'opacity-55' : ''}`}>
                  <span className="block text-xs font-semibold">{stop.time}</span>
                  {next && <span className="block text-[10px] font-semibold text-amber-600 dark:text-amber-400">{t.route.minutesAway(MINUTES_AWAY)}</span>}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProductShowcase({ copy, locale }: { copy: WelcomeCopy; locale: Locale }) {
  const { showcase } = copy;
  return (
    <section id="showcase" aria-labelledby="showcase-heading" className="scroll-mt-16 py-14 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-extrabold tracking-wide text-sky-800 dark:bg-sky-400/15 dark:text-sky-300">
            {showcase.eyebrow}
          </p>
          <h2 id="showcase-heading" className="mt-3 text-2xl font-black tracking-tight text-[var(--w-ink)] sm:text-4xl">
            {showcase.title}
          </h2>
          <p className="mt-2.5 text-base text-[var(--w-ink-muted)]">{showcase.subtitle}</p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <figure className="m-0">
            <MapBackdrop>
              <StopCardDemo locale={locale} />
            </MapBackdrop>
            <figcaption className="mt-3">
              <span className="block text-base font-extrabold text-[var(--w-ink)]">{showcase.card.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-[var(--w-ink-muted)]">{showcase.card.body}</span>
            </figcaption>
          </figure>
          <figure className="m-0">
            <MapBackdrop>
              <RouteDemo locale={locale} />
            </MapBackdrop>
            <figcaption className="mt-3">
              <span className="block text-base font-extrabold text-[var(--w-ink)]">{showcase.route.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-[var(--w-ink-muted)]">{showcase.route.body}</span>
            </figcaption>
          </figure>
        </div>
        <p className="mt-4 text-xs text-[var(--w-ink-muted)]">{showcase.demoNote}</p>
      </div>
    </section>
  );
}
