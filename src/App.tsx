import { lazy, Suspense, useEffect, useState, useMemo } from 'react';
import { MessageSquarePlus, RotateCw } from 'lucide-react';
import type { TimeFilterMode } from './TimeFilter';
import {
  fetchMultipleCities,
  getCitiesInViewport,
  MIN_DATA_LOAD_ZOOM,
  getPointStatus,
  isWithinTimeWindow,
  type City
} from './api';
import { servesOn } from './cities/schedule';
import { taipeiClock, type TaipeiClock } from './utils/taipeiTime';
import { cityRegistry } from './cities/cityRegistry';
import { searchableStopText, useStopText } from './i18n/stopTranslations';
import type { UnifiedTrashCollectionPoint } from './types';
import './App.css';
import AdSense from './AdSense';
import { updateThemeColor, initializeThemeColor } from './utils/themeColor';
import { useFavorites } from './hooks/useFavorites';
import { useDataMeta, oldestUpdate } from './hooks/useDataMeta';
import { useIosPwaBlurWorkaround } from './hooks/useIosPwaBlurWorkaround';
import { getPointIdFromUrl, getCityFromPointId } from './utils/share';
import { Navbar } from './Navbar';
import { FilterBar } from './FilterBar';
import { formatList, useI18n } from './i18n';

// Split MapLibre (~1 MB + CSS) and on-demand dialogs out of the initial bundle so the
// app shell paints and becomes interactive without waiting for the map engine to parse.
const TrashMap = lazy(() => import('./Map'));
const AboutModal = lazy(() => import('./AboutModal'));
const Menu = lazy(() => import('./Menu').then(module => ({ default: module.Menu })));

function App() {
  const { t, locale } = useI18n();
  const [points, setPoints] = useState<UnifiedTrashCollectionPoint[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  // Whether the first load failed outright; the message is rendered in the current language
  const [error, setError] = useState(false);
  // `?q=` makes searches linkable (and is the target of the site's SearchAction structured data)
  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '');
  const [timeFilterMode, setTimeFilterMode] = useState<TimeFilterMode>('all');
  const [showStarredOnly, setShowStarredOnly] = useState(false);
  // Taiwan time and weekday; debug time (About dialog) overrides the minutes only
  const [realClock, setRealClock] = useState<TaipeiClock>(() => taipeiClock());
  const [selectedCity, setSelectedCity] = useState<City>(() => {
    // Check if user has a saved preference
    const saved = localStorage.getItem('selectedCity');
    // Validate saved city exists in registry, otherwise default to first city
    if (saved && cityRegistry.hasCity(saved)) {
      return saved as City;
    }
    return cityRegistry.getCityIds()[0];
  });
  const [loadedCities, setLoadedCities] = useState<City[]>([]);
  const [failedCities, setFailedCities] = useState<City[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [currentZoom, setCurrentZoom] = useState(11);
  const [darkMode, setDarkMode] = useState(() => {
    // Check if user has a saved preference
    const saved = localStorage.getItem('darkMode');
    if (saved !== null) return saved === 'true';
    // Otherwise check system preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [scrollToSupport, setScrollToSupport] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [isStarredListOpen, setIsStarredListOpen] = useState(false);
  const [viewportBounds, setViewportBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
  } | null>(null);

  // Favorites hook
  const { starredPointIds, toggleStar, starredCount } = useFavorites();
  const dataMeta = useDataMeta();
  const dataUpdatedAt = oldestUpdate(dataMeta, loadedCities);
  useIosPwaBlurWorkaround();

  const handleViewportChange = (bounds: { north: number; south: number; east: number; west: number }, zoom: number) => {
    setViewportBounds(bounds);
    setCurrentZoom(zoom);
  };
  const [debugTime, setDebugTime] = useState<string>('');

  // Initial loading overlay covers the map only until MapLibre is ready; city data
  // fetches in parallel and uses the subtle top-right pill if it finishes after the basemap.
  const initialLoading = !mapLoaded && !error;
  // Data updating state: show subtle indicator instead of blocking UI
  const isUpdatingData = !dataLoaded;

  // Keep the search term in the URL so a search can be shared or deep-linked
  useEffect(() => {
    const url = new URL(window.location.href);
    if (searchTerm) url.searchParams.set('q', searchTerm);
    else url.searchParams.delete('q');
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [searchTerm]);

  // Initialize theme color on mount
  useEffect(() => {
    initializeThemeColor();
  }, []);

  useEffect(() => {
    // Save dark mode preference and update document class
    localStorage.setItem('darkMode', darkMode.toString());
    document.documentElement.classList.toggle('dark', darkMode);

    // Update theme-color meta tag for iOS/Android status bar
    updateThemeColor(darkMode);
  }, [darkMode]);

  useEffect(() => {
    // Tick on the minute so countdowns and statuses stay current; also picks up midnight
    const interval = setInterval(() => setRealClock(taipeiClock()), 60000);
    // A backgrounded tab's timers are throttled; resync as soon as it's visible again
    const onVisible = () => document.visibilityState === 'visible' && setRealClock(taipeiClock());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const clock = useMemo<TaipeiClock>(() => {
    if (!debugTime) return realClock;
    const [hours, minutes] = debugTime.split(':').map(Number);
    return { ...realClock, minutes: (hours ?? 0) * 60 + (minutes ?? 0) };
  }, [realClock, debugTime]);

  useEffect(() => {
    // Save city preference
    localStorage.setItem('selectedCity', selectedCity);
  }, [selectedCity]);

  // Determine which cities should be loaded based on viewport
  // Also include the city from shared point URL if present
  const citiesToLoad = useMemo(() => {
    const cities = getCitiesInViewport(viewportBounds, currentZoom);
    let result = cities.length === 0 ? [selectedCity] : cities;
    
    // Check if there's a shared point in URL and include its city
    const sharedPointId = getPointIdFromUrl();
    if (sharedPointId) {
      const sharedPointCity = getCityFromPointId(sharedPointId);
      if (sharedPointCity && cityRegistry.hasCity(sharedPointCity) && !result.includes(sharedPointCity as City)) {
        result = [...result, sharedPointCity as City];
      }
    }
    
    return result;
  }, [viewportBounds, currentZoom, selectedCity]);

  // English stop names also make search work in English (Tianmu finds 天母), and Japanese kanji forms in Japanese
  const stopText = useStopText(citiesToLoad, locale);

  // Check if user is viewing an unsupported area
  const isViewingUnsupportedArea = useMemo(() => {
    // Only show unsupported feedback when zoomed in enough but no cities in viewport
    if (!viewportBounds || currentZoom < MIN_DATA_LOAD_ZOOM) return false;
    const citiesInView = getCitiesInViewport(viewportBounds, currentZoom);
    return citiesInView.length === 0;
  }, [viewportBounds, currentZoom]);

  // Taichung's map data is today's stops only, so it is refetched when the Taiwan date changes
  const loadKey = [
    [...citiesToLoad].sort().join(','),
    citiesToLoad.includes('taichung') ? realClock.weekday : '',
    reloadToken,
  ].join('|');

  // Load data only when the set of cities changes (not on every zoom/pan)
  // biome-ignore lint/correctness/useExhaustiveDependencies: loadKey encodes citiesToLoad (and the weekday/retry token)
  useEffect(() => {
    if (loadKey === loadedKey) return;
    let cancelled = false;
    setDataLoaded(false);

    fetchMultipleCities(citiesToLoad).then(({ points: data, loaded, failed }) => {
      if (cancelled) return;
      setFailedCities(failed);
      // Before anything has loaded there is no map to fall back to; afterwards the banner is enough
      if (loaded.length === 0 && failed.length > 0 && !initialLoadComplete) {
        setError(true);
        return;
      }
      setPoints(data);
      setLoadedCities(loaded);
      setLoadedKey(loadKey);
      setError(false);
      setDataLoaded(true);
      setInitialLoadComplete(true);
    });
    return () => {
      cancelled = true;
    };
  }, [loadKey]);

  const retryLoad = () => {
    setError(false);
    setReloadToken(token => token + 1);
  };

  // Search and starred filters don't depend on the clock, so they aren't redone every minute
  const searchedPoints = useMemo(() => {
    let filtered = points;
    if (showStarredOnly) {
      const starred = new Set(starredPointIds);
      filtered = filtered.filter(point => starred.has(point.id));
    }
    if (searchTerm) {
      const search = searchTerm.trim().toLowerCase();
      filtered = filtered.filter(point =>
        searchableStopText(point, stopText.translations[point.source as City]).includes(search),
      );
    }
    return filtered;
  }, [points, showStarredOnly, starredPointIds, searchTerm, stopText.translations]);

  const filteredPoints = useMemo(() => {
    if (timeFilterMode === 'all') return searchedPoints;
    if (timeFilterMode === 'now') {
      return searchedPoints.filter(point => getPointStatus(point, clock) === 'active');
    }
    const windowMinutes = { '30min': 30, '1hour': 60, '3hours': 180 }[timeFilterMode];
    return searchedPoints.filter(point =>
      servesOn(point, clock.weekday) &&
      isWithinTimeWindow(point.arrivalTime, point.departureTime, clock.minutes, windowMinutes)
    );
  }, [searchedPoints, timeFilterMode, clock]);

  // Active and upcoming counts for the time filter (stops not served today count as neither)
  const { activeCount, upcomingCount } = useMemo(() => {
    let active = 0;
    let upcoming = 0;
    for (const point of points) {
      const status = getPointStatus(point, clock);
      if (status === 'active') active++;
      else if (status === 'upcoming') upcoming++;
    }
    return { activeCount: active, upcomingCount: upcoming };
  }, [points, clock]);

  const handleMapLoaded = () => {
    setMapLoaded(true);
    window.dispatchEvent(new Event('app:map-ready'));
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white dark:bg-neutral-950">
      {/* Real fixed opaque top cap for iOS 26/27 standalone PWA scroll-edge sampling */}
      <div className="ios-pwa-top-cap" aria-hidden="true" />
      <Navbar
        selectedCity={selectedCity}
        onCityChange={setSelectedCity}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onMenuClick={() => setIsMenuOpen(!isMenuOpen)}
      />
      <FilterBar
        timeFilterMode={timeFilterMode}
        onTimeFilterChange={setTimeFilterMode}
        showStarredOnly={showStarredOnly}
        onToggleStarred={() => setShowStarredOnly(!showStarredOnly)}
        activeCount={activeCount}
        upcomingCount={upcomingCount}
        isStarredListOpen={isStarredListOpen}
        onToggleStarredList={() => setIsStarredListOpen(!isStarredListOpen)}
        starredCount={starredCount}
      />
      {isMenuOpen && (
        <Suspense fallback={null}>
          <Menu
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode(!darkMode)}
            onAboutClick={() => {
              setScrollToSupport(false);
              setIsAboutOpen(true);
            }}
            onSupportClick={() => {
              setScrollToSupport(true);
              setIsAboutOpen(true);
            }}
          />
        </Suspense>
      )}

      <main id="main-content" className="flex min-h-0 flex-1 flex-col" style={{ paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}>
        <section className="relative min-h-[320px] flex-1 overflow-hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {/* Full-screen loading only on initial load */}
          {initialLoading && (
            <div className="absolute inset-0 z-50 flex h-full w-full flex-col items-center justify-center bg-white dark:bg-neutral-950">
              <div className="h-10 w-10 rounded-full border-3 border-neutral-200 border-t-neutral-900 spinner dark:border-neutral-800 dark:border-t-neutral-100" />
              <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">{t.app.loadingMap}</p>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white px-4 dark:bg-neutral-950">
              <p className="text-sm font-medium text-red-600 dark:text-red-400">{t.app.loadError}</p>
              <button
                type="button"
                onClick={retryLoad}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                {t.app.retry}
              </button>
            </div>
          )}
          {/* Mount the map immediately so MapLibre and tiles load in parallel with city JSON */}
          {!error && (
            <>
              <Suspense fallback={null}>
                <TrashMap
                  points={selectedRoute ? points : filteredPoints}
                  darkMode={darkMode}
                  onMapLoaded={handleMapLoaded}
                  selectedRoute={selectedRoute}
                  onRouteSelect={setSelectedRoute}
                  onViewportChange={handleViewportChange}
                  clock={clock}
                  starredPointIds={starredPointIds}
                  onToggleStar={toggleStar}
                  isStarredListOpen={isStarredListOpen}
                  onCloseStarredList={() => setIsStarredListOpen(false)}
                  allPoints={points}
                />
              </Suspense>
              {/* Subtle loading indicator for data updates */}
              {failedCities.length > 0 && dataLoaded && (
                <div role="alert" className="absolute top-3 left-3 right-3 z-20 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-red-200 bg-red-50/95 px-4 py-3 text-sm text-red-800 shadow-lg backdrop-blur-md dark:border-red-900/80 dark:bg-red-950/90 dark:text-red-200">
                  <span className="flex-1">
                    {t.app.cityLoadFailed(formatList(failedCities.map(city => t.cities[city]), locale))}
                  </span>
                  <button
                    type="button"
                    onClick={retryLoad}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white/80 px-2.5 text-xs font-medium text-red-800 transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-red-900/60 dark:text-red-100 dark:hover:bg-red-900"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.app.retry}
                  </button>
                </div>
              )}
              {isUpdatingData && mapLoaded && (
                <div className="absolute top-3 right-14 z-20 flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white/95 px-3 shadow-md backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95">
                  <div className="h-3.5 w-3.5 rounded-full border-2 border-neutral-200 border-t-sky-600 spinner dark:border-neutral-700 dark:border-t-sky-400" />
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{t.app.loadingCities}</span>
                </div>
              )}
              {/* Feedback button for unsupported areas */}
              {isViewingUnsupportedArea && (
                <div className="absolute bottom-20 left-3 right-3 z-20 mx-auto max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg backdrop-blur-md dark:border-amber-900/80 dark:bg-amber-950/90 md:bottom-4 md:left-3 md:right-auto">
                  <div className="flex items-start gap-3">
                    <MessageSquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-sm font-semibold text-amber-950 dark:text-amber-100">
                        {t.app.unsupportedTitle}
                      </p>
                      <p className="mb-2 text-xs leading-relaxed text-amber-800 dark:text-amber-200/90">
                        {t.app.unsupportedBody(formatList(cityRegistry.getCityIds().map(city => t.cities[city]), locale))}
                      </p>
                      <a
                        href={`https://github.com/yukaii/garbage/issues/new?title=${encodeURIComponent(t.app.requestCityIssueTitle)}&body=${encodeURIComponent(t.app.requestCityIssueBody)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 underline-offset-4 hover:underline dark:text-amber-300"
                      >
                        {t.app.requestCity}
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

      </main>

      {/* Ad Section - Mobile and Desktop */}
      {import.meta.env.VITE_ADSENSE_CLIENT_ID && import.meta.env.VITE_ADSENSE_SLOT_ID && (
        <aside className="border-t border-neutral-200/80 bg-neutral-50 px-4 py-3 dark:border-neutral-800/80 dark:bg-neutral-950" style={{ paddingLeft: 'max(1rem, env(safe-area-inset-left))', paddingRight: 'max(1rem, env(safe-area-inset-right))' }}>
          <div className="mx-auto max-w-5xl">
            <div className="mb-2 text-center text-[10px] text-neutral-400 dark:text-neutral-500">
              {t.app.ad}
            </div>
            <AdSense
              client={import.meta.env.VITE_ADSENSE_CLIENT_ID}
              slot={import.meta.env.VITE_ADSENSE_SLOT_ID}
              format="auto"
              responsive={true}
              className="mx-auto max-w-3xl"
            />
          </div>
        </aside>
      )}

      <footer className="hidden border-t border-neutral-200/80 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-500 dark:border-neutral-800/80 dark:bg-neutral-950 dark:text-neutral-400 md:block md:px-6" style={{ paddingLeft: 'max(1.5rem, env(safe-area-inset-left))', paddingRight: 'max(1.5rem, env(safe-area-inset-right))', paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}>
        {/* Crawlable links to the static city schedules (scripts/prerender.ts): Google
            renders this page with JS, so the <noscript> copies in index.html don't count
            as internal links, and city queries were landing on this page instead. */}
        {/* Kept in Chinese in every language: the schedule pages are Chinese-only, and these
            links are what search engines follow to them */}
        <nav aria-label="各縣市垃圾車時間表" lang="zh-Hant-TW" className="mx-auto mb-1.5 flex flex-wrap gap-x-3 gap-y-1">
          <a
            href="/live/"
            className="underline-offset-4 hover:text-sky-600 hover:underline dark:hover:text-sky-400"
          >
            各縣市即時動態
          </a>
          {/* Static street-bin pages (/bins/, scripts/prerender.ts) */}
          <a
            href="/bins/taipei/"
            className="underline-offset-4 hover:text-sky-600 hover:underline dark:hover:text-sky-400"
          >
            台北市垃圾桶位置
          </a>
          {cityRegistry.getAllAdapters().map(adapter => (
            <a
              key={adapter.cityId}
              href={`/${adapter.cityId}/`}
              className="underline-offset-4 hover:text-sky-600 hover:underline dark:hover:text-sky-400"
            >
              {adapter.displayName}垃圾車時間表
            </a>
          ))}
        </nav>
        <div className="mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            {t.app.dataSource}
            {dataUpdatedAt && t.app.dataUpdatedAt(dataUpdatedAt)}
            {t.app.dataDisclaimer}
            <button
              onClick={() => {
                setScrollToSupport(false);
                setIsAboutOpen(true);
              }}
              className="ml-1 font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
              type="button"
            >
              {t.app.readMore}
            </button>
          </span>
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                setScrollToSupport(true);
                setIsAboutOpen(true);
              }}
              className="font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
              type="button"
            >
              {t.app.buyCoffee}
            </button>
            <a
              href="https://github.com/yukaii/garbage/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sky-600 underline-offset-4 hover:underline dark:text-sky-400"
            >
              {t.app.reportIssue}
            </a>
          </div>
        </div>
      </footer>

      {isAboutOpen && (
        <Suspense fallback={null}>
          <AboutModal
            open={isAboutOpen}
            onClose={() => {
              setIsAboutOpen(false);
              setScrollToSupport(false);
            }}
            totalPoints={points.length}
            activeCount={activeCount}
            upcomingCount={upcomingCount}
            debugTime={debugTime}
            onDebugTimeChange={setDebugTime}
            scrollToSupport={scrollToSupport}
            dataMeta={dataMeta}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
