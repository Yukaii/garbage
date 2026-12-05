import { describe, expect, test } from 'bun:test';
import { balanceParens, parseCsv, parseStreetBinCsv } from './streetBins';
import { validateRecords } from './validate';

const HEADER = '行政區,地址,經度,緯度,備註,設置單位';

describe('parseCsv', () => {
  test('handles quotes, doubled quotes, CRLF and blank lines', () => {
    expect(parseCsv('a,"b,c","say ""hi"""\r\n\r\nd,e,f\n')).toEqual([
      ['a', 'b,c', 'say "hi"'],
      ['d', 'e', 'f'],
    ]);
  });
});

describe('parseStreetBinCsv', () => {
  test('street rows keep upstream columns, trimmed, with numeric coordinates', () => {
    const csv = `﻿${HEADER}\n士林區,士商路189號科教館 ,121.517258,25.095291,嚴禁投入家用垃圾，違者重罰新臺幣6000元,環境保護局\n`;
    expect(parseStreetBinCsv(csv, 'street')).toEqual([
      {
        行政區: '士林區',
        地址: '士商路189號科教館',
        經度: 121.517258,
        緯度: 25.095291,
        備註: '嚴禁投入家用垃圾，違者重罰新臺幣6000元',
        設置單位: '環境保護局',
        kind: 'street',
      },
    ]);
  });

  test('repairs rows whose longitude and latitude are swapped upstream', () => {
    const csv = `${HEADER}\n中正區,公園路捷運台大站4號出入口),25.042533,121.51636,,環境保護局\n`;
    const [row] = parseStreetBinCsv(csv, 'street');
    expect([row!.經度, row!.緯度]).toEqual([121.51636, 25.042533]);
    expect(row!.地址).toBe('公園路捷運台大站4號出入口');
  });

  test('balanceParens keeps paired notes and drops strays', () => {
    expect(balanceParens('士東路180號對面(大葉高島屋停車場出口正對面)')).toBe('士東路180號對面(大葉高島屋停車場出口正對面)');
    expect(balanceParens('中山北路三段)美術公園')).toBe('中山北路三段美術公園');
  });

  test('a changed header fails instead of publishing misaligned columns', () => {
    expect(() => parseStreetBinCsv('行政區,地點,經度,緯度\n', 'venue')).toThrow(/header/);
  });
});

describe('validateRecords without times', () => {
  const records = Array.from({ length: 600 }, () => ({ name: '士東路', time: '', lat: 25.1, lng: 121.5 }));

  test('checkTimes: false skips the HHMM check', () => {
    expect(validateRecords({ records, minRecords: 500, checkTimes: false })).toEqual([]);
  });

  test('time checks stay on by default', () => {
    expect(validateRecords({ records, minRecords: 500 }).join()).toMatch(/HHMM/);
  });
});
