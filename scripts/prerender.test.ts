import { expect, test } from 'bun:test';
import {
  aggregateStops,
  analyticsTag,
  cityMeta,
  describeWeekdayCoverage,
  escapeHtml,
  formatSchedule,
  renderLivePage,
  renderSchedulePage,
} from './prerender';
import { MON_TUE_THU_FRI_SAT, summarizeWeekdayCoverage } from '../src/cities/schedule';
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

test('live city index meta mentions live GPS, district count, and busiest districts once', () => {
  const { title, description, heading } = cityMeta('new-taipei', '新北市', [
    ['板橋區', 50], ['烏來區', 2], ['三重區', 40], ['中和區', 45], ['新莊區', 30], ['土城區', 20], ['蘆洲區', 25],
  ]);
  expect(title).toBe('新北市垃圾車即時動態與時間表｜7 區即時位置、路線查詢');
  expect(heading).toBe('新北市垃圾車即時動態與時間表');
  expect(title.split('新北市')).toHaveLength(2);
  expect(title.length).toBeLessThanOrEqual(60);
  expect(description.length).toBeLessThanOrEqual(160);
  expect(description).toContain('板橋區、中和區、三重區、新莊區、蘆洲區、土城區等 7 區');
  expect(description).toContain('即時 GPS');
  expect(description).not.toContain('烏來區');
});

test('Taipei city index meta states timetable estimate honestly and surfaces off days', () => {
  const coverage = summarizeWeekdayCoverage([{ schedule: { garbage: MON_TUE_THU_FRI_SAT } }]);
  const { title, description, heading } = cityMeta('taipei', '台北市', [['大安區', 40], ['信義區', 30]], coverage);
  expect(title).toBe('台北市垃圾車時間表｜2 區停靠點、路線與班表預估動態');
  expect(heading).toBe('台北市垃圾車時間表');
  expect(title).not.toContain('即時');
  expect(title.length).toBeLessThanOrEqual(60);
  expect(description).toContain('週三、週日停收');
  expect(description).toContain('台北市未公開即時 GPS，互動地圖以班表預估車輛動態');
  expect(description.length).toBeLessThanOrEqual(160);
});

test('non-live county index meta preserves PR #36 title and counts townships', () => {
  const { title, description } = cityMeta('changhua', '彰化縣', [['彰化市', 10], ['鹿港鎮', 5]]);
  expect(title).toBe('彰化縣垃圾車時間表｜2 鄉鎮市停靠點、路線與時間查詢');
  expect(description).toStartWith('依鄉鎮市查詢彰化縣');
  expect(title).not.toContain('即時');
  expect(description).not.toContain('即時');
});

test('describeWeekdayCoverage formats uniform and mixed schedules from data', () => {
  const uniform = summarizeWeekdayCoverage([{ schedule: { garbage: MON_TUE_THU_FRI_SAT } }]);
  expect(describeWeekdayCoverage('台北市', uniform)).toContain('週一、週二、週四、週五、週六收運，週三、週日停收');

  const mixed = summarizeWeekdayCoverage([
    ...Array.from({ length: 19 }, () => ({ schedule: { garbage: [1, 2, 4, 5, 6] } })),
    { schedule: { garbage: [1, 2, 3, 4, 5, 6] } },
  ]);
  expect(describeWeekdayCoverage('台中市', mixed)).toContain('週日停收，週三（僅 1 筆）多數路線停收');

  expect(describeWeekdayCoverage('測試市', summarizeWeekdayCoverage([{}]))).toBe('');
});

test('live city index JSON-LD includes the live GPS dataset, while Taipei stays timetable-only', () => {
  const ntpcHtml = renderSchedulePage('new-taipei', undefined, '', cityMeta('new-taipei', '新北市', [['板橋區', 50]]), '');
  expect(ntpcHtml).toContain('https://data.gov.tw/dataset/122972');
  expect(ntpcHtml).toContain('即時 GPS 位置');
  expect(ntpcHtml).toContain('<h1>新北市垃圾車即時動態與時間表</h1>');

  const taipeiHtml = renderSchedulePage('taipei', undefined, '', cityMeta('taipei', '台北市', [['大安區', 50]]), '');
  expect(taipeiHtml).not.toContain('即時 GPS 位置');
  expect(taipeiHtml).not.toContain('data.gov.tw/dataset/');
  expect(taipeiHtml).toContain('<h1>台北市垃圾車時間表</h1>');
});

test('renderLivePage separates live GPS cities from timetable-estimate cities', () => {
  const wedSunOff = summarizeWeekdayCoverage([{ schedule: { garbage: MON_TUE_THU_FRI_SAT } }]);
  const html = renderLivePage([
    { cityId: 'taipei', displayName: '台北市', districtCount: 12, stopCount: 4000, coverage: wedSunOff },
    { cityId: 'new-taipei', displayName: '新北市', districtCount: 29, stopCount: 26000, coverage: wedSunOff },
    { cityId: 'taichung', displayName: '台中市', districtCount: 29, stopCount: 36000, coverage: wedSunOff },
    { cityId: 'kaohsiung', displayName: '高雄市', districtCount: 35, stopCount: 11000, coverage: wedSunOff },
  ], 'G-TEST1234');
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)">/);
  expect(titleMatch?.[1].length).toBeLessThanOrEqual(60);
  expect(descMatch?.[1].length).toBeLessThanOrEqual(160);
  expect(html).toContain('<link rel="canonical" href="https://garbage.yukai.dev/live/">');
  expect(html).toContain('支援即時 GPS 追蹤的縣市（新北市、台中市）');
  expect(html).toContain('依班表預估位置的縣市（台北市、高雄市）');
  expect(html).toContain('https://data.gov.tw/dataset/122972');
  expect(html).toContain('https://data.gov.tw/dataset/83558');
  expect(html).toContain('週三、週日停收');
  expect(html).toContain('<script async src="https://www.googletagmanager.com/gtag/js?id=G-TEST1234"></script>');
  expect(html).toContain(`gtag('event','open_map',{"from":"live_page","transport_type":"beacon"})`);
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
