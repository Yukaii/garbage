import { expect, test } from 'bun:test';
import { cityRegistry } from '../cities/cityRegistry';
import { detectAppLocale, MESSAGES } from './index';
import { SUPPORTED_LOCALES } from './locales';

test('every locale names every registered city and has an About source for it', () => {
  for (const locale of SUPPORTED_LOCALES) {
    for (const city of cityRegistry.getCityIds()) {
      expect(MESSAGES[locale].cities[city]).toBeTruthy();
      expect(MESSAGES[locale].about.sources[city]).toBeTruthy();
    }
  }
});

test('every locale has the same list lengths as the zh-TW source', () => {
  const source = MESSAGES['zh-TW'];
  for (const locale of SUPPORTED_LOCALES) {
    const t = MESSAGES[locale];
    expect(t.about.features.length).toBe(source.about.features.length);
    expect(t.about.faq.length).toBe(source.about.faq.length);
    expect(t.about.howSteps('x').length).toBe(source.about.howSteps('x').length);
  }
});

test('detectAppLocale: link, then saved choice, then browser, then zh-TW', () => {
  expect(detectAppLocale('?lang=ja', 'en', ['ko-KR'])).toBe('ja');
  expect(detectAppLocale('', 'en', ['ko-KR'])).toBe('en');
  expect(detectAppLocale('', null, ['fr-FR', 'ko-KR'])).toBe('ko');
  expect(detectAppLocale('', null, [], 'en-US')).toBe('en');
  expect(detectAppLocale('', 'nonsense', ['fr-FR'])).toBe('zh-TW');
});

test('detectAppLocale gives crawlers the Chinese page unless a link names a language', () => {
  const googlebot = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
  expect(detectAppLocale('', null, ['en-US'], 'en-US', googlebot)).toBe('zh-TW');
  expect(detectAppLocale('?lang=en', null, ['en-US'], 'en-US', googlebot)).toBe('en');
});

test('weekday labels cover Monday to Sunday', () => {
  expect(MESSAGES['zh-TW'].weekday(1)).toBe('週一');
  expect(MESSAGES.en.weekday(7)).toBe('Sun');
  expect(MESSAGES.ja.weekday(3)).toBe('水曜');
  expect(MESSAGES.ko.weekday(6)).toBe('토요일');
});
