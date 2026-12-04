import { describe, expect, test } from 'bun:test';
import { cityRegistry } from '../cities/cityRegistry';
import {
  buildUrlWithLocale,
  COPY,
  detectInitialLocale,
  localeFromPath,
  parseLocaleTag,
  SUPPORTED_LOCALES,
  WELCOME_CITIES,
} from './i18n';

describe('welcome i18n locale detection', () => {
  test('prefers ?lang= over navigator languages', () => {
    expect(detectInitialLocale('/welcome/', '?lang=ko', ['en-US', 'ja'])).toBe('ko');
    expect(detectInitialLocale('/welcome/', '?lang=ja', ['ko-KR'])).toBe('ja');
    expect(detectInitialLocale('/welcome/', '?lang=en-US', ['zh-TW'])).toBe('en');
    expect(detectInitialLocale('/welcome/', '?lang=zh-Hant', ['en-US'])).toBe('zh-TW');
  });

  test('falls back to navigator.languages in preference order', () => {
    expect(detectInitialLocale('/welcome/', '', ['fr-FR', 'ko-KR', 'en-US'])).toBe('ko');
    expect(detectInitialLocale('/welcome/', '', ['ja-JP'])).toBe('ja');
    expect(detectInitialLocale('/welcome/', '', [], 'en-GB')).toBe('en');
  });

  test('defaults to zh-TW when query and browser locales are unsupported', () => {
    expect(detectInitialLocale('/welcome/', '', ['fr-FR', 'de-DE'])).toBe('zh-TW');
    expect(detectInitialLocale('/welcome/', '?lang=es', ['pt-BR'])).toBe('zh-TW');
  });

  test('parseLocaleTag handles short aliases and case', () => {
    expect(parseLocaleTag('KR')).toBe('ko');
    expect(parseLocaleTag('jp')).toBe('ja');
    expect(parseLocaleTag('zh_TW')).toBe('zh-TW');
    expect(parseLocaleTag('')).toBeNull();
  });

  test('the /welcome/<slug>/ path wins over ?lang= and the browser', () => {
    expect(detectInitialLocale('/welcome/ja/', '?lang=ko', ['en-US'])).toBe('ja');
    expect(detectInitialLocale('/welcome/zh-tw/', '', ['en-US'])).toBe('zh-TW');
    expect(localeFromPath('/welcome/')).toBeNull();
    expect(localeFromPath('/welcome/fr/')).toBeNull();
    expect(localeFromPath('/welcome/ko')).toBe('ko');
  });

  test('buildUrlWithLocale moves to the locale path, dropping ?lang= but keeping the rest', () => {
    expect(buildUrlWithLocale('https://garbage.yukai.dev/welcome/?ref=menu&lang=en#how-it-works', 'ko'))
      .toBe('https://garbage.yukai.dev/welcome/ko/?ref=menu#how-it-works');
    expect(buildUrlWithLocale('https://garbage.yukai.dev/welcome/en/', 'zh-TW'))
      .toBe('https://garbage.yukai.dev/welcome/zh-tw/');
  });
});

describe('welcome city metadata stays in sync with cityRegistry', () => {
  test('matches cityRegistry IDs and zh-TW display names', () => {
    const registryCities = cityRegistry.getCityOptions();
    expect(WELCOME_CITIES.map((c) => c.id)).toEqual(registryCities.map((c) => c.value));
    expect(WELCOME_CITIES.map((c) => c.zhName)).toEqual(registryCities.map((c) => c.label));
    for (const city of WELCOME_CITIES) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(city.names[locale].length).toBeGreaterThan(0);
        expect(city.note[locale].length).toBeGreaterThan(0);
      }
    }
  });

  test('every supported locale has complete copy and credit handle', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const c = COPY[locale];
      expect(c.story.creditAuthorHandle).toBe('@yun_san1208');
      expect(c.tips.items).toHaveLength(COPY['zh-TW'].tips.items.length);
      // The "+1 …" bubble in HeroScene is a fixed 76px pill
      for (const feedback of c.hero.game.hitFeedback) expect(feedback.length).toBeLessThanOrEqual(7);
      expect(c.hero.game.scoreLabel(3)).toContain('3');
    }
  });
});
