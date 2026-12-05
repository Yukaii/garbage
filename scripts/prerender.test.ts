import { expect, test } from 'bun:test';
import { aggregateStops, analyticsTag, cityMeta, escapeHtml, formatSchedule, renderSchedulePage } from './prerender';
import type { UnifiedTrashCollectionPoint } from '../src/types';

const stop: UnifiedTrashCollectionPoint = {
  id: 'taichung-same-id', city: '台中市', district: '大安區', village: '中庄里',
  location: '中山南路一號', route: 'KEQ-0001', arrivalTime: '1800', departureTime: '1805',
  longitude: '120.6', latitude: '24.3', source: 'taichung', schedule: { garbage: [1] },
};

test('combines weekdays and collection types without changing source schedules', () => {
  const result = aggregateStops([
    stop, { ...stop, schedule: { garbage: [5, 1] } },
    { ...stop, schedule: { recycling: [2] } },
  ]);
  expect(result).toHaveLength(1);
  expect(result[0].schedule).toEqual({ garbage: [1, 5], recycling: [2] });
  expect(stop.schedule).toEqual({ garbage: [1] });
});

test('retains separate locations, districts, visits and truck identities even with colliding IDs', () => {
  expect(aggregateStops([
    stop, { ...stop, location: '中山南路二號' }, { ...stop, district: '大甲區' },
    { ...stop, arrivalTime: '1900' }, { ...stop, departureTime: '1810' },
    { ...stop, carSeq: '第2車' }, { ...stop, longitude: '120.7' },
  ])).toHaveLength(7);
});

test('escapes source strings in table cells and attributes', () => {
  expect(escapeHtml('<站點 & "路線" \'車次\'>')).toBe('&lt;站點 &amp; &quot;路線&quot; &#39;車次&#39;&gt;');
});

test('types sharing the same days are listed together', () => {
  expect(formatSchedule({ ...stop, schedule: { garbage: [1, 2, 4, 5, 6], recycling: [1, 2, 4, 5, 6], foodscraps: [3] } }))
    .toBe('垃圾、資源回收：週一、週二、週四、週五、週六；廚餘：週三');
});

test('city index meta names the district count and the busiest districts once', () => {
  const { title, description } = cityMeta('新北市', [['板橋區', 50], ['烏來區', 2], ['三重區', 40], ['中和區', 45], ['新莊區', 30], ['土城區', 20], ['蘆洲區', 25]]);
  expect(title).toBe('新北市垃圾車時間表｜7 區停靠點、路線與時間查詢');
  expect(title.split('新北市')).toHaveLength(2);
  expect(description).toContain('板橋區、中和區、三重區、新莊區、蘆洲區、土城區等 7 區');
  expect(description).not.toContain('烏來區');
});

test('county index meta counts townships, not districts', () => {
  const { title, description } = cityMeta('彰化縣', [['彰化市', 10], ['鹿港鎮', 5]]);
  expect(title).toBe('彰化縣垃圾車時間表｜2 鄉鎮市停靠點、路線與時間查詢');
  expect(description).toStartWith('依鄉鎮市查詢彰化縣');
});

test('static schedule pages omit GA tag when VITE_GA_ID is empty', () => {
  expect(analyticsTag(undefined, 'taipei', '大安區')).toBe('');
  expect(analyticsTag('', 'taipei')).toBe('');
  expect(analyticsTag('   ', 'taipei')).toBe('');

  const html = renderSchedulePage('taipei', '大安區', '<p>stops</p>', undefined, '');
  expect(html).not.toContain('googletagmanager.com/gtag/js');
  expect(html).not.toContain('open_map');
  expect(html).not.toContain('utm_');
});

test('static district and city pages include async GA tag and open_map click event without UTM params', () => {
  const districtHtml = renderSchedulePage('taipei', '大安區', '<p>stops</p>', undefined, 'G-TEST1234');
  expect(districtHtml).toContain('<script async src="https://www.googletagmanager.com/gtag/js?id=G-TEST1234"></script>');
  expect(districtHtml).toContain(`gtag('config',"G-TEST1234")`);
  expect(districtHtml).toContain('data-open-map');
  expect(districtHtml).toContain(`gtag('event','open_map',{"city":"taipei","district":"大安區","from":"schedule_page","transport_type":"beacon"})`);
  expect(districtHtml).not.toContain('utm_');

  const cityHtml = renderSchedulePage('new-taipei', undefined, '<p>index</p>', undefined, 'G-TEST1234');
  expect(cityHtml).toContain('<script async src="https://www.googletagmanager.com/gtag/js?id=G-TEST1234"></script>');
  expect(cityHtml).toContain(`gtag('event','open_map',{"city":"new-taipei","from":"schedule_page","transport_type":"beacon"})`);
  expect(cityHtml).not.toContain('"district"');
  expect(cityHtml).not.toContain('utm_');
});
