import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  ExternalLink,
  Heart,
  Map as MapIcon,
  Moon,
  Music,
  Sun,
} from 'lucide-react';
import {
  buildUrlWithLocale,
  COPY,
  detectInitialLocale,
  LOCALE_LABELS,
  LOCALE_OG,
  LOCALE_SLUGS,
  localeFromPath,
  localePath,
  SUPPORTED_LOCALES,
  WELCOME_BASE_PATH,
  WELCOME_CITIES,
  type Locale,
} from './i18n';
import { HeroScene } from './HeroScene';
import { ScrollRoadSection } from './ScrollRoadSection';

const INSTAGRAM_POST_URL = 'https://www.instagram.com/p/DgSM2h1n4lU/';
const INSTAGRAM_AUTHOR_URL = 'https://www.instagram.com/yun_san1208/';
const ORIGIN = 'https://garbage.yukai.dev';
const THEME_COLOR = { light: '#fffbf2', dark: '#0b1120' } as const;

function currentLocale(): Locale {
  return detectInitialLocale(window.location.pathname, window.location.search, navigator.languages, navigator.language);
}

function setMeta(selector: string, content: string) {
  document.querySelector(selector)?.setAttribute('content', content);
}

function BrandTruckIcon() {
  return (
    <svg
      viewBox="0 0 36 28"
      className="h-7 w-9 shrink-0"
      aria-hidden="true"
    >
      <rect x="2" y="6" width="20" height="15" rx="3" fill="#facc15" stroke="#1c1917" strokeWidth="2" />
      <rect x="3" y="13" width="18" height="4" fill="#0d9488" />
      <path d="M22 8 H29 Q33 8 34 14 V21 H22 Z" fill="#facc15" stroke="#1c1917" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 10 H29 L31.5 14 H24 Z" fill="#bae6fd" stroke="#1c1917" strokeWidth="1.5" />
      <circle cx="9" cy="22.5" r="3.5" fill="#1e293b" stroke="#facc15" strokeWidth="1.5" />
      <circle cx="27" cy="22.5" r="3.5" fill="#1e293b" stroke="#facc15" strokeWidth="1.5" />
    </svg>
  );
}

/** Decorative night street along the bottom of the final CTA: the truck rolls past, notes trailing. */
function CtaNightStreet() {
  return (
    <svg
      viewBox="0 0 960 120"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full sm:h-32"
      aria-hidden="true"
    >
      <g fill="#fef9c3">
        <circle cx="60" cy="18" r="1.6" className="anim-star" />
        <circle cx="210" cy="34" r="1.3" className="anim-star-delayed" />
        <circle cx="770" cy="22" r="1.7" className="anim-star" />
        <circle cx="900" cy="40" r="1.3" className="anim-star-delayed" />
      </g>
      {/* Rooftops with water towers */}
      <path
        d="M0 86 V58 H70 V44 H150 V62 H230 V50 H300 V86 Z M660 86 V54 H740 V40 H820 V60 H890 V48 H960 V86 Z"
        fill="#0b1222"
      />
      <g fill="#0b1222">
        <rect x="96" y="32" width="14" height="12" rx="2" />
        <rect x="762" y="28" width="14" height="12" rx="2" />
      </g>
      <g fill="#fde68a" opacity="0.55">
        <rect x="20" y="66" width="8" height="9" rx="1" />
        <rect x="92" y="54" width="8" height="9" rx="1" />
        <rect x="180" y="70" width="8" height="9" rx="1" />
        <rect x="700" y="64" width="8" height="9" rx="1" />
        <rect x="790" y="52" width="8" height="9" rx="1" />
        <rect x="910" y="60" width="8" height="9" rx="1" />
      </g>
      {/* Road */}
      <rect x="0" y="86" width="960" height="34" fill="#020617" />
      <line x1="0" y1="104" x2="960" y2="104" stroke="#facc15" strokeWidth="3" strokeDasharray="22 18" opacity="0.6" />
      {/* Truck rolling left to right across the card */}
      <g className="anim-cta-drive">
        <g transform="translate(0 46) scale(1.5)">
          <text x="44" y="0" fontSize="12" fill="#2dd4bf" fontWeight="900">♪</text>
          <text x="56" y="-6" fontSize="10" fill="#fb7185" fontWeight="900">♫</text>
          <rect x="2" y="6" width="20" height="15" rx="3" fill="#facc15" stroke="#1c1917" strokeWidth="1.6" />
          <rect x="3" y="13" width="18" height="4" fill="#0d9488" />
          <path d="M22 8 H29 Q33 8 34 14 V21 H22 Z" fill="#facc15" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M24 10 H29 L31.5 14 H24 Z" fill="#bae6fd" />
          <circle cx="9" cy="22.5" r="3.5" fill="#1e293b" stroke="#facc15" strokeWidth="1.3" />
          <circle cx="27" cy="22.5" r="3.5" fill="#1e293b" stroke="#facc15" strokeWidth="1.3" />
        </g>
      </g>
    </svg>
  );
}

function getInitialTheme(): { dark: boolean; manual: boolean } {
  try {
    const saved = localStorage.getItem('darkMode');
    if (saved === 'true' || saved === 'false') {
      return { dark: saved === 'true', manual: true };
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return {
    dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
    manual: false,
  };
}

export default function WelcomeApp() {
  const [locale, setLocale] = useState<Locale>(currentLocale);
  const [themeState, setThemeState] = useState(getInitialTheme);
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const copy = COPY[locale];
  // Open the map in the language this page is shown in
  const mapHref = locale === 'zh-TW' ? '/' : `/?lang=${LOCALE_SLUGS[locale]}`;

  // Legacy `?lang=xx` links move to their `/welcome/<slug>/` page
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('lang')) {
      window.history.replaceState(null, '', buildUrlWithLocale(window.location.href, currentLocale()));
    }
  }, []);

  // Sync <html lang>, title, description, canonical and social meta whenever locale changes.
  // The prerendered /welcome/<slug>/ pages already ship these; this keeps client-side switches honest.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = copy.meta.title;
    setMeta('meta[name="description"]', copy.meta.description);
    setMeta('meta[property="og:title"]', copy.meta.title);
    setMeta('meta[property="og:description"]', copy.meta.description);
    setMeta('meta[name="twitter:title"]', copy.meta.title);
    setMeta('meta[name="twitter:description"]', copy.meta.description);
    setMeta('meta[property="og:locale"]', LOCALE_OG[locale]);
    const path = localeFromPath(window.location.pathname) ? localePath(locale) : WELCOME_BASE_PATH;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${ORIGIN}${path}`);
    setMeta('meta[property="og:url"]', `${ORIGIN}${path}`);
  }, [locale, copy.meta.title, copy.meta.description]);

  // Keep locale in sync on browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setLocale(currentLocale());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Apply theme classes and follow system preference when not manually overridden
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', themeState.dark);
    root.classList.toggle('light', !themeState.dark);
    // A manual override must win over the media-queried theme-color tags
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      if (themeState.manual) {
        meta.removeAttribute('media');
        meta.setAttribute('content', themeState.dark ? THEME_COLOR.dark : THEME_COLOR.light);
      }
    }
    if (themeState.manual) {
      try {
        localStorage.setItem('darkMode', String(themeState.dark));
      } catch {
        // Ignore storage write errors
      }
    }
  }, [themeState]);

  useEffect(() => {
    if (themeState.manual) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setThemeState({ dark: event.matches, manual: false });
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [themeState.manual]);

  // Follow prefers-reduced-motion live
  useEffect(() => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const handleSelectLocale = (next: Locale) => {
    setLocale(next);
    // A choice made here is the visitor's choice for the map too (same key the app reads)
    try {
      localStorage.setItem('locale', next);
    } catch {
      // Private mode: the choice lasts for this visit only
    }
    const nextUrl = buildUrlWithLocale(window.location.href, next);
    if (nextUrl !== window.location.href) {
      window.history.pushState(null, '', nextUrl);
    }
  };

  const handleToggleTheme = () => {
    setThemeState((prev) => ({ dark: !prev.dark, manual: true }));
  };

  return (
    <div className="min-h-screen bg-[var(--w-bg)] text-[var(--w-ink)] transition-colors duration-200">
      <a href="#main-content" className="welcome-skip-link">
        {copy.skipToContent}
      </a>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--w-border)] bg-[var(--w-bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6">
          <a
            href={mapHref}
            className="inline-flex items-center gap-2 rounded-xl py-1 text-base font-black tracking-tight text-[var(--w-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <BrandTruckIcon />
            <span>{copy.nav.brand}</span>
          </a>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language switcher */}
            <nav aria-label={copy.nav.langLabel}>
              <div className="inline-flex items-center rounded-full border border-[var(--w-border)] bg-[var(--w-surface)] p-0.5">
                {SUPPORTED_LOCALES.map((code) => {
                  const active = locale === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      lang={code}
                      aria-pressed={active}
                      onClick={() => handleSelectLocale(code)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-500 ${
                        active
                          ? 'bg-amber-400 text-stone-950'
                          : 'text-[var(--w-ink-muted)] hover:text-[var(--w-ink)]'
                      }`}
                    >
                      {LOCALE_LABELS[code].short}
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={themeState.dark ? copy.nav.toggleThemeLight : copy.nav.toggleThemeDark}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--w-border)] bg-[var(--w-surface)] text-[var(--w-ink)] transition-colors hover:bg-[var(--w-surface-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              {themeState.dark ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-stone-700" aria-hidden="true" />
              )}
            </button>

            {/* Quick open map button */}
            <a
              href={mapHref}
              className="hidden items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300 sm:inline-flex"
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.nav.openMap}</span>
            </a>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* ================= HERO ================= */}
        <section className="relative overflow-hidden pt-5 pb-10 sm:pt-7 sm:pb-14">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="zine-pill inline-flex items-center gap-2 rounded-full bg-[var(--w-surface)] px-3.5 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                <Music className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>{copy.hero.badge}</span>
              </div>

              <h1 className="mt-3 text-3xl leading-[1.15] font-black tracking-tight text-balance text-[var(--w-ink)] sm:text-5xl">
                <span className="block">{copy.hero.titleLine1}</span>{' '}
                <span className="mt-1 inline-block decoration-amber-400 decoration-4 underline-offset-8 sm:underline">
                  {copy.hero.titleLine2}
                </span>
              </h1>

              <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[var(--w-ink-muted)] sm:text-base">
                {copy.hero.subtitle}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={mapHref}
                  className="zine-button-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-black sm:text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                >
                  <MapIcon className="h-5 w-5" aria-hidden="true" />
                  <span>{copy.hero.ctaPrimary}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#how-it-works"
                  className="zine-pill inline-flex items-center gap-1.5 rounded-full bg-[var(--w-surface)] px-5 py-2.5 text-sm font-bold text-[var(--w-ink)] transition-colors hover:bg-[var(--w-surface-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                >
                  <span>{copy.hero.ctaSecondary}</span>
                  <ChevronRight className="h-4 w-4 text-[var(--w-ink-muted)]" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Hand-made animated SVG hero illustration + toss mini-game */}
            <div className="mt-6 sm:mt-7">
              <HeroScene copy={copy} reducedMotion={reducedMotion} />
            </div>
          </div>
        </section>

        {/* ================= STORY & INSPIRATION CREDIT ================= */}
        <section
          aria-labelledby="story-heading"
          className="border-y border-[var(--w-border)] bg-[var(--w-surface-soft)]/70 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="grid items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/12 px-3 py-1 text-xs font-extrabold tracking-wide text-orange-800 dark:bg-orange-400/15 dark:text-orange-300">
                  {copy.story.eyebrow}
                </p>
                <h2
                  id="story-heading"
                  className="mt-3 text-2xl leading-snug font-black tracking-tight text-[var(--w-ink)] sm:text-3xl"
                >
                  {copy.story.title}
                </h2>
                <div className="mt-4 space-y-4 text-base leading-relaxed text-[var(--w-ink-muted)]">
                  <p>{copy.story.paragraphs[0]}</p>
                  <p>{copy.story.paragraphs[1]}</p>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
                {/* Pull-quote ticket card */}
                <figure className="zine-card rounded-2xl p-6">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-amber-700 uppercase dark:text-amber-300">
                    <span aria-hidden="true">🛵</span>
                    <span>{copy.story.nightBadge}</span>
                  </div>
                  <blockquote className="mt-3 text-lg leading-snug font-black text-[var(--w-ink)] sm:text-xl">
                    {copy.story.quote}
                  </blockquote>
                  <figcaption className="mt-3 text-xs font-medium text-[var(--w-ink-muted)]">
                    {copy.story.quoteCaption}
                  </figcaption>
                </figure>

                {/* Warm inspiration credit */}
                <aside className="rounded-2xl border-2 border-dashed border-amber-500/50 bg-amber-50/80 p-5 text-sm leading-relaxed text-stone-800 dark:border-amber-400/40 dark:bg-amber-950/25 dark:text-amber-100">
                  <div className="flex items-start gap-3">
                    <Heart
                      className="mt-0.5 h-5 w-5 shrink-0 fill-rose-500 text-rose-500"
                      aria-hidden="true"
                    />
                    <p>
                      {copy.story.creditPrefix}
                      <a
                        href={INSTAGRAM_AUTHOR_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={copy.story.creditAriaAuthor}
                        className="font-extrabold text-amber-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-amber-300 dark:hover:text-amber-200"
                      >
                        {copy.story.creditAuthorHandle}
                      </a>
                      {copy.story.creditMiddle}
                      <a
                        href={INSTAGRAM_POST_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={copy.story.creditAriaPost}
                        className="inline-flex items-baseline gap-1 font-extrabold text-amber-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-amber-300 dark:hover:text-amber-200"
                      >
                        <span>{copy.story.creditComicTitle}</span>
                        <ExternalLink className="inline h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />
                      </a>
                      {copy.story.creditSuffix}
                    </p>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </section>

        {/* ================= SCROLL-DRIVEN HOW IT WORKS ================= */}
        <ScrollRoadSection copy={copy} reducedMotion={reducedMotion} />

        {/* ================= COVERED CITIES ================= */}
        <section
          aria-labelledby="cities-heading"
          className="border-y border-[var(--w-border)] bg-[var(--w-surface-soft)]/70 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2 rounded-full bg-amber-400/25 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
                  {copy.cities.eyebrow}
                </p>
                <h2
                  id="cities-heading"
                  className="mt-3 text-2xl font-black tracking-tight text-[var(--w-ink)] sm:text-4xl"
                >
                  {copy.cities.title}
                </h2>
                <p className="mt-2.5 text-base text-[var(--w-ink-muted)]">
                  {copy.cities.subtitle}
                </p>
              </div>
              <a
                href={mapHref}
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-extrabold text-teal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-teal-300"
              >
                <span>{copy.cities.mapCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {WELCOME_CITIES.map((city) => (
                <li key={city.id}>
                  <a
                    href={`/${city.id}/`}
                    className="zine-card group flex h-full flex-col justify-between rounded-2xl p-5 transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-lg font-black text-[var(--w-ink)]">
                          {city.names[locale]}
                        </h3>
                        {city.names[locale] !== city.zhName && (
                          <span className="text-xs font-bold text-[var(--w-ink-muted)]" lang="zh-TW">
                            {city.zhName}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-[var(--w-ink-muted)]">
                        {city.note[locale]}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[var(--w-border)] pt-3 text-xs font-extrabold text-teal-700 dark:text-teal-300">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{copy.cities.scheduleCta}</span>
                      </span>
                      <ChevronRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                        aria-hidden="true"
                      />
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ================= TIPS FOR VISITORS ================= */}
        <section aria-labelledby="tips-heading" className="py-14 sm:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full bg-teal-500/12 px-3 py-1 text-xs font-extrabold tracking-wide text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                {copy.tips.eyebrow}
              </p>
              <h2
                id="tips-heading"
                className="mt-3 text-2xl font-black tracking-tight text-[var(--w-ink)] sm:text-4xl"
              >
                {copy.tips.title}
              </h2>
              <p className="mt-2.5 text-base text-[var(--w-ink-muted)]">
                {copy.tips.subtitle}
              </p>
            </div>

            <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              {copy.tips.items.map((tip, idx) => (
                <li
                  key={tip.title}
                  className={`zine-card rounded-2xl p-5 lg:col-span-2 ${idx === 4 ? 'md:col-span-2 lg:col-span-3' : idx === 3 ? 'lg:col-span-3' : ''}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400 text-xs font-black text-stone-950">
                      0{idx + 1}
                    </span>
                    <span className="rounded-full bg-[var(--w-surface-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--w-ink-muted)]">
                      {tip.badge}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-extrabold text-[var(--w-ink)]">
                    {tip.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--w-ink-muted)]">
                    {tip.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================= FINAL CTA ================= */}
        <section className="pb-16 sm:pb-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="zine-card relative overflow-hidden rounded-3xl border-stone-950 bg-[#111a30] px-6 pt-10 pb-36 text-center text-white dark:border-[#26334d] sm:px-12 sm:pt-14 sm:pb-40">
              <CtaNightStreet />
              <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
                {copy.finalCta.title}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-base text-stone-300">
                {copy.finalCta.body}
              </p>
              <div className="mt-7 flex justify-center">
                <a
                  href={mapHref}
                  className="zine-button-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-base font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <MapIcon className="h-5 w-5" aria-hidden="true" />
                  <span>{copy.finalCta.button}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-[var(--w-border)] bg-[var(--w-surface)] py-10 text-sm text-[var(--w-ink-muted)]">
        <div className="mx-auto max-w-5xl space-y-5 px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 font-extrabold text-[var(--w-ink)]">
              <BrandTruckIcon />
              <span>{copy.nav.brand}</span>
            </div>
            <nav aria-label={copy.footer.navLabel} className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold">
              <a
                href={mapHref}
                className="hover:text-[var(--w-ink)] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
              >
                {copy.footer.openMap}
              </a>
              <a
                href="/llms.txt"
                className="hover:text-[var(--w-ink)] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
              >
                {copy.footer.llms}
              </a>
              <a
                href="https://mcp.garbage.yukai.dev/mcp"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--w-ink)] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
              >
                {copy.footer.mcp}
              </a>
              <a
                href="https://github.com/Yukaii/garbage"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--w-ink)] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
              >
                {copy.footer.github}
              </a>
            </nav>
          </div>

          <p className="text-xs leading-relaxed">
            {copy.story.creditPrefix}
            <a
              href={INSTAGRAM_AUTHOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[var(--w-ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              {copy.story.creditAuthorHandle}
            </a>
            {copy.story.creditMiddle}
            <a
              href={INSTAGRAM_POST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[var(--w-ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              {copy.story.creditComicTitle}
            </a>
            {copy.story.creditSuffix}
          </p>

          <p className="text-xs leading-relaxed opacity-85">{copy.footer.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
