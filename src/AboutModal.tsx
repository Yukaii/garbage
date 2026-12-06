import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Info, X, Bug } from 'lucide-react';
import { getPlatformInfo } from './utils/platform';
import { formatDataDate, type DataMeta } from './hooks/useDataMeta';
import { cityRegistry, type City } from './cities/cityRegistry';
import { LIVE_CITIES, LIVE_SOURCES } from './live/feeds';
import { formatList, useI18n } from './i18n';
import { LOCALE_HTML_LANG } from './i18n/locales';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  totalPoints: number;
  activeCount: number;
  upcomingCount: number;
  debugTime?: string;
  onDebugTimeChange?: (time: string) => void;
  scrollToSupport?: boolean;
  dataMeta?: DataMeta | null;
}

function UpdatedAt({ meta, city }: { meta?: DataMeta | null; city: City }) {
  const { t } = useI18n();
  const date = formatDataDate(meta?.[city]?.updatedAt);
  if (!date) return null;
  return <span className="ml-1 text-xs text-neutral-500 dark:text-neutral-400">{t.about.updatedAt(date)}</span>;
}

const SOURCE_LINKS: { city: City; href: string }[] = [
  { city: 'taipei', href: 'https://data.taipei/' },
  { city: 'new-taipei', href: 'https://data.ntpc.gov.tw/' },
  { city: 'keelung', href: 'https://green-cycle.klcg.gov.tw/' },
  { city: 'taoyuan', href: 'https://route.tyoem.gov.tw/' },
  { city: 'hsinchu', href: 'https://7966.hccg.gov.tw/' },
  { city: 'taichung', href: 'https://data.gov.tw/dataset/84004' },
  { city: 'kaohsiung', href: 'https://data.kcg.gov.tw/' },
  { city: 'changhua', href: 'https://hwms.moenv.gov.tw/dispPageBox/route/routeCP.aspx?ddsPageID=ROUTE' },
  { city: 'yunlin', href: 'https://hwms.moenv.gov.tw/dispPageBox/route/routeCP.aspx?ddsPageID=ROUTE' },
];

const LINK = 'font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400';
const CARD = 'rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60';

export default function AboutModal({
  open,
  onClose,
  totalPoints,
  activeCount,
  upcomingCount,
  debugTime,
  onDebugTimeChange,
  scrollToSupport = false,
  dataMeta,
}: AboutModalProps) {
  const { t, locale } = useI18n();
  const cities = formatList(cityRegistry.getCityIds().map(city => t.cities[city]), locale);
  const formatCount = (n: number) => n.toLocaleString(LOCALE_HTML_LANG[locale]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [showDebugSettings, setShowDebugSettings] = useState(false);
  const supportSectionRef = useRef<HTMLDivElement>(null);
  const [platformInfo] = useState(() => getPlatformInfo());

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timeout = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    // Scroll to support section if requested
    if (scrollToSupport && supportSectionRef.current) {
      const scrollTimeout = window.setTimeout(() => {
        supportSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }, 100);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = previousOverflow;
        window.clearTimeout(timeout);
        window.clearTimeout(scrollTimeout);
      };
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timeout);
    };
  }, [open, onClose, scrollToSupport]);

  if (!open) return null;

  const handleBackdropClick = () => {
    onClose();
  };

  const handleDialogClick = (event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 pr-[max(1rem,var(--safe-right))] pl-[max(1rem,var(--safe-left))] pt-[calc(1.5rem+var(--pwa-top-inset))] pb-[calc(1.5rem+var(--safe-bottom))] backdrop-blur-sm"
      role="presentation"
      onClick={handleBackdropClick}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl outline-none dark:border-neutral-800 dark:bg-neutral-950"
        ref={dialogRef}
        onClick={handleDialogClick}
      >
        <header className="flex items-start justify-between gap-4 border-b border-neutral-200/80 px-5 py-4 dark:border-neutral-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
              <Info className="h-4 w-4" aria-hidden="true" />
              {t.about.label}
            </div>
            <h2 id="about-modal-title" className="mt-1.5 text-lg font-semibold text-neutral-900 dark:text-neutral-100 md:text-xl">
              {t.appName}
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              {t.about.intro(cities)}
              <a
                href={`/welcome/${locale.toLowerCase()}/`}
                className="ml-1.5 font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
              >
                {t.about.welcomeLink}
              </a>
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-neutral-500 transition-colors hover:border-neutral-200 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 dark:hover:border-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            aria-label={t.about.close}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-6 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300 md:text-base">
          <div className="flex flex-wrap gap-2 text-xs text-neutral-600 dark:text-neutral-400">
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 tabular-nums dark:border-neutral-800 dark:bg-neutral-900/60">
              {t.about.statLoaded(formatCount(totalPoints))}
            </span>
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 tabular-nums dark:border-neutral-800 dark:bg-neutral-900/60">
              {t.about.statActive(formatCount(activeCount))}
            </span>
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 tabular-nums dark:border-neutral-800 dark:bg-neutral-900/60">
              {t.about.statUpcoming(formatCount(upcomingCount))}
            </span>
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 dark:border-neutral-800 dark:bg-neutral-900/60">
              {t.about.statOffline}
            </span>
          </div>

          <section>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.featuresTitle}</h3>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {t.about.features.map(feature => (
                <li key={feature.title} className={CARD}>
                  <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{feature.title}</h4>
                  <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">{feature.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.howTitle}</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm md:text-base">
              {t.about.howSteps(cities).map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          <section>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.sourcesTitle}</h3>
            <p className="mt-2 text-sm md:text-base">{t.about.sourcesBody}</p>
            <ul className="mt-3 space-y-2 text-sm md:text-base">
              {SOURCE_LINKS.map(({ city, href }) => (
                <li key={city}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {t.about.sources[city]}
                  </a>
                  <UpdatedAt meta={dataMeta} city={city} />
                </li>
              ))}
              {LIVE_CITIES.map(city => (
                <li key={`live-${city}`}>
                  <a href={LIVE_SOURCES[city].dataset} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {t.about.liveSources[city]}
                  </a>
                </li>
              ))}
              <li>
                <a href="https://www.tgos.tw/" target="_blank" rel="noopener noreferrer" className={LINK}>
                  {t.about.tgos}
                </a>
                <span className="ml-1 text-xs text-neutral-500 dark:text-neutral-400">{t.about.tgosNote}</span>
              </li>
              <li>
                <a href="https://data.gov.tw/dataset/121355" target="_blank" rel="noopener noreferrer" className={LINK}>
                  {t.about.binSource}
                </a>
              </li>
            </ul>
            <p className="mt-3 text-xs text-neutral-500 md:text-sm dark:text-neutral-400">{t.about.liveNote}</p>
          </section>

          <section>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.faqTitle}</h3>
            <div className="mt-3 space-y-2.5">
              {t.about.faq.map(item => (
                <details key={item.q} className={CARD}>
                  <summary className="cursor-pointer text-sm font-semibold text-neutral-900 dark:text-neutral-100">{item.q}</summary>
                  <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.authorsTitle}</h3>
            <div className="mt-3 space-y-2 text-sm md:text-base">
              <div>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">{t.about.author}</span>
                <a
                  href="https://github.com/Yukaii"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
                >
                  Yukaii
                </a>
              </div>
              <div>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">{t.about.contributors}</span>
                <a
                  href="https://github.com/pastleo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
                >
                  PastLeo
                </a>
              </div>
            </div>
          </section>

          {/* Support Section */}
          <section ref={supportSectionRef} className="scroll-mt-6">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 md:text-lg">{t.about.supportTitle}</h3>
            <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60">
              <p className="text-sm text-neutral-700 dark:text-neutral-300">
                {t.about.supportBody}
              </p>
              <div className="mt-4 flex justify-center">
                <a
                  href="https://www.buymeacoffee.com/yukaii"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block transition-transform hover:scale-105"
                >
                  <img
                    src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png"
                    alt={t.app.buyCoffee}
                    className="h-[60px] w-[217px]"
                  />
                </a>
              </div>
            </div>
          </section>

          {/* Debug Settings Section */}
          <section className="border-t border-neutral-200/80 pt-6 dark:border-neutral-800/80">
            <button
              type="button"
              onClick={() => setShowDebugSettings(!showDebugSettings)}
              className="flex w-full items-center gap-2 text-sm font-semibold text-neutral-500 transition-colors hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
            >
              <Bug className="h-4 w-4" />
              開發者除錯模式
              <span className="ml-auto text-xs opacity-60">
                {showDebugSettings ? '▼' : '▶'}
              </span>
            </button>

            {showDebugSettings && (
              <div className="mt-4 space-y-4">
                {/* Platform Information */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-4 dark:border-sky-900/80 dark:bg-sky-950/30">
                  <h4 className="text-sm font-semibold text-sky-900 dark:text-sky-200">
                    📱 平台資訊
                  </h4>
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-sky-700 dark:text-sky-300">裝置類型：</span>
                      <span className="font-medium text-sky-900 dark:text-sky-100">
                        {platformInfo.isAndroid ? 'Android' : platformInfo.isIOS ? 'iOS' : 'Desktop'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700 dark:text-sky-300">瀏覽器：</span>
                      <span className="font-medium text-sky-900 capitalize dark:text-sky-100">
                        {platformInfo.browser}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700 dark:text-sky-300">獨立模式：</span>
                      <span className="font-medium text-sky-900 dark:text-sky-100">
                        {platformInfo.isStandalone ? '✓ 已安裝' : '✗ 未安裝'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700 dark:text-sky-300">PWA 安裝支援：</span>
                      <span className="font-medium text-sky-900 dark:text-sky-100">
                        {platformInfo.canInstall ? '✓ 支援' : '✗ 不支援'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700 dark:text-sky-300">User Agent：</span>
                      <span className="truncate font-mono text-[10px] text-sky-900 dark:text-sky-100">
                        {navigator.userAgent.slice(0, 40)}...
                      </span>
                    </div>
                  </div>
                </div>

                {/* Time Testing */}
                {onDebugTimeChange && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/80 dark:bg-amber-950/30">
                    <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      🚛 時間模擬測試
                    </h4>
                    <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
                      設定自訂時間來測試垃圾車預估位置與篩選狀態。此設定僅影響目前畫面顯示，不會改動實際資料。
                    </p>

                    <div className="mt-4 space-y-3">
                      <div>
                        <label htmlFor="debug-time" className="block text-xs font-medium text-amber-900 dark:text-amber-200">
                          測試時間（HH:MM 格式）
                        </label>
                        <input
                          id="debug-time"
                          type="time"
                          value={debugTime || ''}
                          onChange={(e) => onDebugTimeChange(e.target.value)}
                          className="mt-1 block h-9 w-full rounded-lg border border-amber-300 bg-white px-3 text-sm text-neutral-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 focus:outline-none dark:border-amber-800 dark:bg-neutral-900 dark:text-white"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const hours = now.getHours().toString().padStart(2, '0');
                            const minutes = now.getMinutes().toString().padStart(2, '0');
                            onDebugTimeChange(`${hours}:${minutes}`);
                          }}
                          className="h-8 rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-50 dark:border-amber-800 dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
                        >
                          套用目前時間
                        </button>
                        <button
                          type="button"
                          onClick={() => onDebugTimeChange('')}
                          className="h-8 rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-50 dark:border-amber-800 dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
                        >
                          恢復正常時間
                        </button>
                      </div>

                      {debugTime && (
                        <div className="rounded-lg bg-amber-100/80 px-3 py-2 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
                          <strong>目前測試時間：</strong> {debugTime}
                          <br />
                          <span className="opacity-75">站點狀態與垃圾車預估位置將依此時間計算</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200/80 bg-neutral-50 px-5 py-3.5 text-xs text-neutral-500 dark:border-neutral-800/80 dark:bg-neutral-950 dark:text-neutral-400">
          <span>{t.about.reportPrompt}</span>
          <a
            href="https://github.com/yukaii/garbage/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 font-medium text-sky-600 transition-colors hover:border-sky-300 hover:bg-sky-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-sky-400 dark:hover:border-neutral-700 dark:hover:bg-neutral-800"
          >
            {t.about.reportLink}
          </a>
        </div>
      </div>
    </div>
  );
}
