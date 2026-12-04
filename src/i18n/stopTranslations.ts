import { useEffect, useState } from 'react';
import type { City } from '../cities/cityRegistry';
import type { UnifiedTrashCollectionPoint } from '../types';
import { toJapaneseKanji } from './jpKanji';
import type { Locale } from './locales';

/**
 * English names for a city's stop data, written at build time by scripts/data/translate-stops.ts
 * to /i18n/<city>.json. Keys are the original Chinese; anything missing stays Chinese.
 */
export interface StopTranslations {
  locations: Record<string, string>;
  villages: Record<string, string>;
  districts: Record<string, string>;
  routes: Record<string, string>;
}

/** A piece of stop data as shown: the main text, and the Chinese original underneath when translated. */
export interface StopText {
  text: string;
  /** The Chinese original, shown smaller under an English translation. */
  original?: string;
  /** Language of `text` when it isn't the page's: Chinese left untranslated, or Japanese kanji. */
  lang?: string;
}

type Field = keyof StopTranslations;

const cache = new Map<City, Promise<StopTranslations | null>>();

function load(city: City): Promise<StopTranslations | null> {
  let request = cache.get(city);
  if (!request) {
    request = fetch(`/i18n/${city}.json`)
      .then(response => (response.ok ? (response.json() as Promise<StopTranslations>) : null))
      .catch(() => null);
    cache.set(city, request);
  }
  return request;
}

/** Whether a locale shows English stop data (Korean readers get the English romanisation too). */
export const usesEnglishStopData = (locale: Locale) => locale === 'en' || locale === 'ko';

/**
 * Loads the translation files for the given cities when the locale needs them (en, ko), and
 * returns a function that turns a stop's Chinese field into what to show.
 * - en/ko: English when known, with the Chinese underneath; otherwise the Chinese.
 * - ja: the Chinese with Japanese kanji forms (臺→台, 區→区, 號→号).
 * - zh-TW: unchanged.
 */
export function useStopText(cities: readonly City[], locale: Locale) {
  const [byCity, setByCity] = useState<Partial<Record<City, StopTranslations>>>({});
  const wanted = usesEnglishStopData(locale) ? [...new Set(cities)].sort().join(',') : '';

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    for (const city of wanted.split(',') as City[]) {
      load(city).then(translations => {
        if (cancelled || !translations) return;
        setByCity(prev => (prev[city] === translations ? prev : { ...prev, [city]: translations }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [wanted]);

  const field = (point: Pick<UnifiedTrashCollectionPoint, 'source'>, key: Field, value: string): StopText => {
    if (!value) return { text: value };
    if (locale === 'ja') return { text: toJapaneseKanji(value), lang: 'ja' };
    if (!usesEnglishStopData(locale)) return { text: value };
    const english = byCity[point.source as City]?.[key][value];
    return english ? { text: english, original: value } : { text: value, lang: 'zh-Hant-TW' };
  };

  /** "Dongshan Vil., Shilin Dist." (original 士林區 東山里); all Chinese unless every part is translated. */
  const title = (point: UnifiedTrashCollectionPoint): StopText => {
    const chinese = [point.district, point.village].filter(Boolean).join(' ');
    const village = point.village ? field(point, 'villages', point.village) : null;
    const district = field(point, 'districts', point.district);
    if (usesEnglishStopData(locale) && district.original && (!village || village.original)) {
      return { text: [village?.text, district.text].filter(Boolean).join(', '), original: chinese };
    }
    if (locale === 'ja') return { text: toJapaneseKanji(chinese), lang: 'ja' };
    return usesEnglishStopData(locale) ? { text: chinese, lang: 'zh-Hant-TW' } : { text: chinese };
  };

  /** The short name lists use: the village, or the district when the stop has no village. */
  const name = (point: UnifiedTrashCollectionPoint): StopText =>
    point.village ? field(point, 'villages', point.village) : field(point, 'districts', point.district);

  return { field, title, name, translations: byCity };
}

/** Search text for a stop in every form a visitor might type: Chinese, English and Japanese kanji. */
export function searchableStopText(
  point: UnifiedTrashCollectionPoint,
  translations: StopTranslations | undefined,
): string {
  const fields: [Field, string][] = [
    ['districts', point.district],
    ['villages', point.village],
    ['locations', point.location],
    ['routes', point.route],
  ];
  return fields
    .flatMap(([field, value]) => [value, translations?.[field][value] ?? '', toJapaneseKanji(value)])
    .join(' ')
    .toLowerCase();
}
