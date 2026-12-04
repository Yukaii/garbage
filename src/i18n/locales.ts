/** Locales shared by the map app and the /welcome/ landing page. */
export type Locale = 'zh-TW' | 'en' | 'ja' | 'ko';

export const SUPPORTED_LOCALES: readonly Locale[] = ['zh-TW', 'en', 'ja', 'ko'] as const;

export const LOCALE_LABELS: Record<Locale, { short: string; native: string }> = {
  'zh-TW': { short: '繁中', native: '繁體中文' },
  en: { short: 'EN', native: 'English' },
  ja: { short: '日本語', native: '日本語' },
  ko: { short: '한국어', native: '한국어' },
};

/** BCP-47 tag for `<html lang>`. */
export const LOCALE_HTML_LANG: Record<Locale, string> = { 'zh-TW': 'zh-Hant-TW', en: 'en', ja: 'ja', ko: 'ko' };

/**
 * Normalize a BCP-47 tag or short alias to one of the 4 supported locales, or null.
 */
export function parseLocaleTag(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;
  if (normalized === 'zh-tw' || normalized === 'zh-hant' || normalized === 'zh-hant-tw' || normalized === 'zh' || normalized === 'tw') {
    return 'zh-TW';
  }
  if (normalized.startsWith('zh-')) return 'zh-TW';
  if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  if (normalized === 'ja' || normalized === 'jp' || normalized.startsWith('ja-')) return 'ja';
  if (normalized === 'ko' || normalized === 'kr' || normalized.startsWith('ko-')) return 'ko';
  return null;
}

/** The first browser language we support, or null. */
export function localeFromNavigator(languages: readonly string[] = [], language?: string): Locale | null {
  const candidates = languages.length > 0 ? languages : language ? [language] : [];
  for (const tag of candidates) {
    const matched = parseLocaleTag(tag);
    if (matched) return matched;
  }
  return null;
}
