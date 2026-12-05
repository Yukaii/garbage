import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { track } from '../utils/analytics';
import { LOCALE_HTML_LANG, localeFromNavigator, parseLocaleTag, type Locale } from './locales';
import { en } from './messages/en';
import { ja } from './messages/ja';
import { ko } from './messages/ko';
import { type Messages, zhTW } from './messages/zh-TW';

export type { Locale } from './locales';
export type { Messages } from './messages/zh-TW';

export const MESSAGES: Record<Locale, Messages> = { 'zh-TW': zhTW, en, ja, ko };

const STORAGE_KEY = 'locale';

/** Search engine crawlers render with an English browser; they get the Chinese page the site ranks with. */
const CRAWLER = /bot|crawl|spider|slurp|bingpreview|mediapartners/i;

/**
 * The app's language: `?lang=` (shared links, /welcome/ hand-off), then the saved choice, then the
 * browser's languages, then zh-TW. `?lang=` isn't saved, so following a link doesn't change the
 * visitor's own setting. Crawlers always get zh-TW unless a link names a language.
 */
export function detectAppLocale(
  search: string,
  saved: string | null,
  navigatorLanguages: readonly string[] = [],
  navigatorLanguage?: string,
  userAgent = '',
): Locale {
  const fromLink = parseLocaleTag(new URLSearchParams(search).get('lang'));
  if (fromLink) return fromLink;
  if (CRAWLER.test(userAgent)) return 'zh-TW';
  return (
    parseLocaleTag(saved) ??
    localeFromNavigator(navigatorLanguages, navigatorLanguage) ??
    'zh-TW'
  );
}

/** "台北市、新北市和台中市" / "Taipei, New Taipei and Taichung": a list in the locale's own grammar. */
export function formatList(items: readonly string[], locale: Locale): string {
  try {
    return new Intl.ListFormat(LOCALE_HTML_LANG[locale], { style: 'long', type: 'conjunction' }).format(items);
  } catch {
    return items.join(locale === 'en' ? ', ' : '、');
  }
}

/** index.html's (Chinese, search-ranked) title, restored when switching back to zh-TW. */
const ORIGINAL_TITLE = typeof document === 'undefined' ? '' : document.title;

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

interface I18nValue {
  locale: Locale;
  t: Messages;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nValue>({ locale: 'zh-TW', t: zhTW, setLocale: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    detectAppLocale(window.location.search, readSaved(), navigator.languages, navigator.language, navigator.userAgent),
  );

  useEffect(() => {
    document.documentElement.lang = LOCALE_HTML_LANG[locale];
    document.title = locale === 'zh-TW' ? ORIGINAL_TITLE : MESSAGES[locale].appName;
  }, [locale]);

  const setLocale = (next: Locale) => {
    if (next !== locale) {
      track('switch_language', { from: locale, to: next });
    }
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode: the choice lasts for this visit only
    }
  };

  return <I18nContext.Provider value={{ locale, t: MESSAGES[locale], setLocale }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
