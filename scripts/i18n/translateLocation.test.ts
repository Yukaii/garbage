import { expect, test } from 'bun:test';
import { toJapaneseKanji } from '../../src/i18n/jpKanji';
import { buildTables, parseNumber, translateLocation } from './translateLocation';
import { romanize, translateRoute, translateVillage } from './translateNames';

const tables = buildTables(
  [
    ['中山北路一段', 'Sec. 1, Zhongshan N. Rd.'],
    ['中山北路二段', 'Sec. 2, Zhongshan N. Rd.'],
    ['天母西路', 'Tianmu W. Rd.'],
    ['天玉街', 'Tianyu St.'],
    ['重慶南路', 'Chongqing S. Rd.'],
    ['重慶北路', 'Chongqing N. Rd.'],
    ['民權路', 'Minquan Rd.'],
  ],
  [
    { zh: '臺北市士林區', en: 'Shilin Dist., Taipei City' },
    { zh: '基隆市安樂區', en: 'Anle Dist., Keelung City' },
    { zh: '桃園市中壢區', en: 'Zhongli Dist., Taoyuan City' },
    { zh: '新竹市香山區', en: 'Xiangshan Dist., Hsinchu City' },
  ],
);

test('addresses follow Chunghwa Post order, smallest unit first', () => {
  expect(translateLocation('臺北市士林區中山北路7段42號前', tables).en).toBe('In front of No. 42, Sec. 7, Zhongshan N. Rd.');
  expect(translateLocation('天玉街38巷18弄6號對面', tables).en).toBe('Opposite No. 6, Aly. 18, Ln. 38, Tianyu St.');
  expect(translateLocation('天母西路10號〈地下室旁〉', tables).en).toBe('No. 10, Tianmu W. Rd. 〈地下室旁〉');
  expect(translateLocation('中山北路二段168巷口', tables).en).toBe('At the entrance of Ln. 168, Sec. 2, Zhongshan N. Rd.');
  expect(translateLocation('桃園市中壢區民權路10號', tables).en).toBe('No. 10, Minquan Rd.');
  expect(translateLocation('基隆市安樂區民權路10號', tables).en).toBe('No. 10, Minquan Rd.');
  expect(translateLocation('新竹市香山區民權路10號', tables).en).toBe('No. 10, Minquan Rd.');
  expect(tables.districts.get('中壢區')).toBe('Zhongli Dist.');
  expect(tables.districts.get('安樂區')).toBe('Anle Dist.');
  expect(tables.districts.get('香山區')).toBe('Xiangshan Dist.');
});

test('base road names are derived from section-only rows', () => {
  expect(tables.roads.get('中山北路')).toBe('Zhongshan N. Rd.');
});

test('anything not fully understood stays Chinese', () => {
  expect(translateLocation('天母轉運站天母國中後門', tables).en).toBeNull();
  expect(translateLocation('天母西路48號財福大樓', tables).en).toBeNull();
});

test('junctions', () => {
  expect(translateLocation('天母西路與民權路口', tables).en).toBe('Junction of Tianmu W. Rd. & Minquan Rd.');
});

test('Chinese numerals', () => {
  expect(parseNumber('七')).toBe(7);
  expect(parseNumber('十二')).toBe(12);
  expect(parseNumber('二十')).toBe(20);
});

test('villages use the official spelling when a road shares the name, else pinyin', () => {
  expect(translateVillage('東山里', tables)?.en).toBe('Dongshan Vil.');
  expect(romanize('長安')).toBe("Chang'an");
  expect(translateRoute('天母-1', tables)).toBe('Tianmu-1');
  expect(translateRoute('A01路線下午', tables)).toBeNull();
});

test('Japanese kanji forms', () => {
  expect(toJapaneseKanji('臺北市士林區天母西路87號前')).toBe('台北市士林区天母西路87号前');
});
