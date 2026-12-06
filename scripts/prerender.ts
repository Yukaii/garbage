import { cityRegistry, type City } from '../src/cities/cityRegistry';
import { summarizeWeekdayCoverage, type WeekdayCoverage } from '../src/cities/schedule';
import { isLiveCity, LIVE_SOURCES } from '../src/live/feeds';
import type { CollectionSchedule, UnifiedTrashCollectionPoint } from '../src/types';
import { weekdayLabel } from '../src/utils/taipeiTime';
import { districtSlugs } from './district-slugs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { COPY, LOCALE_OG, localePath, SUPPORTED_LOCALES } from '../src/welcome/i18n';
import WelcomeApp from '../src/welcome/WelcomeApp';
import { parseStreetBins, type StreetBin } from '../src/utils/streetBins';

const origin = 'https://garbage.yukai.dev';
const buildDate = new Date().toISOString().slice(0, 10);
const collator = new Intl.Collator('zh-TW');
const types = { garbage: '垃圾', recycling: '資源回收', foodscraps: '廚餘' } as const;

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

// Keep distinct visits, but merge duplicate weekday/type records without relying
// on adapter IDs (some IDs discard Chinese location names). No raw JSON is shipped.
export function aggregateStops(points: UnifiedTrashCollectionPoint[]): UnifiedTrashCollectionPoint[] {
  const stops = new Map<string, UnifiedTrashCollectionPoint>();
  for (const point of points) {
    const key = JSON.stringify([point.district, point.village, point.location, point.route,
      point.carSeq, point.team, point.arrivalTime, point.departureTime, point.longitude, point.latitude]);
    const existing = stops.get(key);
    if (!existing) {
      stops.set(key, { ...point, schedule: point.schedule ? structuredClone(point.schedule) : undefined });
      continue;
    }
    for (const [type, days] of Object.entries(point.schedule ?? {}) as [keyof CollectionSchedule, number[]][]) {
      existing.schedule ??= {};
      existing.schedule[type] = [...new Set([...(existing.schedule[type] ?? []), ...days])].sort((a, b) => a - b);
    }
  }
  return [...stops.values()].sort((a, b) => collator.compare(a.route, b.route)
    || a.arrivalTime.localeCompare(b.arrivalTime) || collator.compare(a.location, b.location));
}

function time(value: string): string {
  return /^\d{3,4}$/.test(value) ? value.padStart(4, '0').replace(/^(\d{2})(\d{2})$/, '$1:$2') : value || '未提供';
}

export function formatSchedule(point: UnifiedTrashCollectionPoint): string {
  if (!point.schedule || !Object.keys(point.schedule).length) return '來源未提供';
  // Types collected on the same days share one entry: "垃圾、資源回收：週一、週四"
  const groups = new Map<string, string[]>();
  for (const type of Object.keys(types) as (keyof CollectionSchedule)[]) {
    const days = point.schedule?.[type];
    if (!days) continue;
    const label = days.length ? days.map(weekdayLabel).join('、') : '無排程';
    groups.set(label, [...(groups.get(label) ?? []), types[type]]);
  }
  return [...groups].map(([days, names]) => `${names.join('、')}：${days}`).join('；');
}

function formatDayList(days: number[]): string {
  return days.map(weekdayLabel).join('、');
}

/**
 * Turn a data-driven `WeekdayCoverage` into a plain-Chinese summary of active and rest days.
 * Returns an empty string when no stops carry an explicit schedule.
 */
export function describeWeekdayCoverage(place: string, coverage: WeekdayCoverage, isCounty = false): string {
  if (coverage.scheduledCount === 0) return '';
  const active = formatDayList(coverage.activeDays);
  if (coverage.uniform) {
    if (coverage.offDays.length) {
      return `${place}固定於${active}收運，${formatDayList(coverage.offDays)}停收（國定假日或臨時異動請以當地清潔隊公告為準）。`;
    }
    return `${place}週一至週日皆有清運（國定假日或臨時異動請以當地清潔隊公告為準）。`;
  }
  const scope = isCounty ? '鄉鎮市與路線' : '路線';
  const restParts: string[] = [];
  if (coverage.offDays.length) restParts.push(`${formatDayList(coverage.offDays)}停收`);
  if (coverage.sparseDays.length) {
    restParts.push(`${coverage.sparseDays.map(day => `${weekdayLabel(day)}（僅 ${coverage.counts[day]} 筆）`).join('、')}多數路線停收`);
  }
  if (restParts.length) {
    return `${place}各站點清運星期依${scope}而異，主要收運日為${active}；${restParts.join('，')}。`;
  }
  return `${place}各站點清運星期依${scope}而異，主要收運日為${active}。`;
}

function describeRestDaysShort(coverage: WeekdayCoverage): string {
  if (coverage.scheduledCount === 0) return '依各站點班表';
  const active = coverage.activeDays.length ? `主要收運：${formatDayList(coverage.activeDays)}` : '';
  const restParts: string[] = [];
  if (coverage.offDays.length) restParts.push(`${formatDayList(coverage.offDays)}停收`);
  if (coverage.sparseDays.length) {
    restParts.push(`${coverage.sparseDays.map(day => `${weekdayLabel(day)}（僅 ${coverage.counts[day]} 筆）`).join('、')}多數停收`);
  }
  return [active, restParts.join('；') || '無固定全市停收日'].filter(Boolean).join('；');
}

function table(points: UnifiedTrashCollectionPoint[], caption: string): string {
  return `<div class="table-scroll" role="region" aria-label="停靠點時間表" tabindex="0"><table><caption>${escapeHtml(caption)}</caption><thead><tr><th scope="col">路線／車次</th><th scope="col">里別</th><th scope="col">停靠地點</th><th scope="col">抵達時間</th><th scope="col">清運星期</th></tr></thead><tbody>${points.map(point => `<tr><td>${escapeHtml([point.team, point.route, point.carSeq === point.route ? '' : point.carSeq].filter(Boolean).join(' / '))}</td><td>${escapeHtml(point.village || '未提供')}</td><td>${escapeHtml(point.location)}</td><td>${escapeHtml(time(point.arrivalTime))}</td><td>${escapeHtml(formatSchedule(point))}</td></tr>`).join('')}</tbody></table></div>`;
}

// City indexes rank for broad queries ("新北垃圾車") and live-status queries ("垃圾車動態").
// Live GPS cities (New Taipei, Taichung) state real-time GPS honestly; Taipei states that the
// map uses timetable estimates; other cities keep PR #36's title/description for clean comparison.
export function cityMeta(
  cityId: City,
  city: string,
  districts: [name: string, stops: number][],
  coverage?: WeekdayCoverage,
): { title: string; description: string; heading: string } {
  const top = [...districts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
  // Counties (彰化縣, 雲林縣) are divided into townships, not 區.
  const unit = city.endsWith('縣') ? '鄉鎮市' : '區';
  const areaLabel = city.endsWith('縣') ? '鄉鎮市' : '行政區';
  if (isLiveCity(cityId)) {
    return {
      title: `${city}垃圾車即時動態與時間表｜${districts.length} ${unit}即時位置、路線查詢`,
      description: `依${areaLabel}查詢${city}垃圾車與資源回收車時間表：${top.join('、')}等 ${districts.length} ${unit}的停靠地點、路線、里別、清運星期與抵達時間；開啟互動地圖可查看官方即時 GPS 垃圾車動態與位置。`,
      heading: `${city}垃圾車即時動態與時間表`,
    };
  }
  if (cityId === 'taipei') {
    const offNote = coverage?.uniform && coverage.offDays.length ? `（${formatDayList(coverage.offDays)}停收）` : '';
    return {
      title: `${city}垃圾車時間表｜${districts.length} ${unit}停靠點、路線與班表預估動態`,
      description: `依${areaLabel}查詢${city}垃圾車與資源回收車時間表${offNote}：${top.join('、')}等 ${districts.length} ${unit}的停靠點、路線與抵達時間。${city}未公開即時 GPS，互動地圖以班表預估車輛動態。`,
      heading: `${city}垃圾車時間表`,
    };
  }
  return {
    title: `${city}垃圾車時間表｜${districts.length} ${unit}停靠點、路線與時間查詢`,
    description: `依${areaLabel}查詢${city}垃圾車與資源回收車時間表：${top.join('、')}等 ${districts.length} ${unit}的停靠地點、路線、里別與抵達時間。也可開啟互動地圖找附近站點。`,
    heading: `${city}垃圾車時間表`,
  };
}

const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

// Same GA4 property as the map app so Google -> static page -> map stays one session.
// Skipped when VITE_GA_ID is empty; no UTM params on internal links (they reset attribution).
export function analyticsTag(gaId: string | undefined, city?: City, district?: string, from?: 'bins_page'): string {
  const id = gaId?.trim();
  if (!id) return '';
  const page = from ?? (city ? 'schedule_page' : 'live_page');
  const eventParams = {
    ...(city ? { city } : {}),
    ...(district ? { district } : {}),
    from: page,
    transport_type: 'beacon',
  };
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${safeJson(id)});document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-open-map]');if(a)gtag('event','open_map',${safeJson(eventParams)});});</script>`;
}

function renderDocument(
  path: string,
  title: string,
  description: string,
  crumbs: { name: string; path: string }[],
  jsonLd: Record<string, unknown>,
  mainHtml: string,
  ga = '',
): string {
  const head = `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${origin}${path}"><link rel="alternate" type="text/plain" href="/llms.txt" title="AI 網站指南"><style>body{font:1rem/1.7 system-ui,sans-serif;color:#17212b;background:#fff;max-width:76rem;margin:auto;padding:1.25rem}a{color:#0756a0}h1{line-height:1.3}nav ul{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;padding-left:1.25rem}.table-scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.9rem}caption{text-align:left;font-weight:bold;padding:.75rem 0}th,td{border:1px solid #cbd5e1;padding:.4rem .6rem;text-align:left;vertical-align:top}th{background:#edf2f7}td:nth-child(4){white-space:nowrap}footer{margin-top:2rem}</style><script type="application/ld+json">${safeJson(jsonLd)}</script>${ga}</head>`;
  return `<!doctype html><html lang="zh-TW">${head}<body><header><nav aria-label="麵包屑">${crumbs.map(crumb => `<a href="${crumb.path}">${escapeHtml(crumb.name)}</a>`).join(' › ')}</nav></header><main>${mainHtml}</main><footer><a href="/">互動垃圾車地圖</a> · <a href="/live/">各縣市即時動態</a> · <a href="/bins/">公共垃圾桶位置</a> · <a href="/llms.txt">AI 網站指南（llms.txt）</a> · <a href="https://mcp.garbage.yukai.dev/mcp">唯讀 MCP 伺服器</a></footer></body></html>`;
}

function cityStatusSection(cityId: City, city: string, coverage: WeekdayCoverage): string {
  const scheduleText = describeWeekdayCoverage(city, coverage, city.endsWith('縣'));
  const scheduleHtml = scheduleText
    ? `<p><strong>清運星期與休息日：</strong>${escapeHtml(scheduleText)}開啟互動地圖後，今日停收的站點會自動以灰階顯示，方便確認今天有沒有垃圾車。</p>`
    : '';
  if (isLiveCity(cityId)) {
    return `<section aria-label="即時動態與清運休息日"><h2>${escapeHtml(city)}垃圾車即時動態與清運休息日</h2><p>互動地圖會顯示${escapeHtml(city)}政府公開的<a href="${LIVE_SOURCES[cityId].dataset}">垃圾車即時 GPS 位置</a>（每 30 秒更新，僅顯示 10 分鐘內回報的車輛；未回報路線則以「班表預估」標示）。更多縣市支援情形請見<a href="/live/">各縣市垃圾車即時動態說明</a>。</p>${scheduleHtml}</section>`;
  }
  if (cityId === 'taipei') {
    return `<section aria-label="即時動態說明與清運休息日"><h2>${escapeHtml(city)}有垃圾車即時動態嗎？</h2><p>${escapeHtml(city)}目前未公開可供查詢的垃圾車即時 GPS 位置，因此互動地圖上的車輛是依公開時刻表推算的「班表預估」位置，而非即時 GPS；實際到站時間請以現場清運為準。想了解哪些縣市支援即時 GPS，請見<a href="/live/">各縣市垃圾車即時動態說明</a>。</p>${scheduleHtml}</section>`;
  }
  return `<section aria-label="清運休息日與地圖車輛位置說明"><h2>${escapeHtml(city)}清運星期與地圖車輛位置說明</h2><p>${escapeHtml(city)}目前在本站尚未提供垃圾車即時 GPS 位置，互動地圖上的車輛是依公開時刻表推算的「班表預估」位置，並非即時 GPS；實際到站時間請以現場清運為準。詳見<a href="/live/">各縣市垃圾車即時動態說明</a>。</p>${scheduleHtml}</section>`;
}

function districtStatusNote(cityId: City, city: string, place: string, coverage: WeekdayCoverage): string {
  const scheduleText = describeWeekdayCoverage(place, coverage, city.endsWith('縣'));
  const scheduleHtml = scheduleText ? `<p><strong>清運星期與休息日：</strong>${escapeHtml(scheduleText)}</p>` : '';
  const liveHtml = isLiveCity(cityId)
    ? `<p>互動地圖支援${escapeHtml(city)}官方即時 GPS 追蹤（未回報路線以「班表預估」標示），詳見<a href="/live/">各縣市即時動態說明</a>。</p>`
    : `<p>${escapeHtml(city)}目前在本站未提供即時 GPS，互動地圖上的車輛位置為「班表預估」，詳見<a href="/live/">各縣市即時動態說明</a>。</p>`;
  return `${scheduleHtml}${liveHtml}`;
}

export function renderSchedulePage(
  cityId: City,
  district: string | undefined,
  body: string,
  meta?: { title: string; description: string; heading?: string },
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const adapter = cityRegistry.getAdapter(cityId);
  const city = adapter.displayName;
  const place = district ? `${city}${district}` : city;
  const path = `/${cityId}/${district ? `${districtSlugs[cityId][district]}/` : ''}`;
  const title = meta?.title ?? `${district || city}垃圾車時間表｜${city}垃圾車與資源回收車停靠點`;
  const description = meta?.description ?? `查詢${place}垃圾車與資源回收車停靠點、路線、里別、抵達時間及來源提供的清運星期。免 JavaScript 瀏覽時間表，也可開啟互動地圖搜尋附近站點。`;
  const heading = meta?.heading ?? `${place}垃圾車時間表`;
  const liveCityIndex = !district && isLiveCity(cityId);
  const crumbs = [{ name: '垃圾車地圖', path: '/' }, { name: city, path: `/${cityId}/` },
    ...(district ? [{ name: district, path }] : [])];
  const jsonLd = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem', position: index + 1, name: crumb.name, item: origin + crumb.path,
      })) },
      { '@type': 'Dataset',
        name: liveCityIndex ? `${place}垃圾車即時動態、停靠點與清運時間表` : `${place}垃圾車停靠點與清運時間表`,
        description,
        url: origin + path, inLanguage: 'zh-TW', spatialCoverage: place,
        isBasedOn: liveCityIndex ? [origin + adapter.dataUrl, LIVE_SOURCES[cityId].dataset] : origin + adapter.dataUrl,
        variableMeasured: liveCityIndex
          ? ['路線', '里別', '停靠地點', '抵達時間', '清運星期', '即時 GPS 位置']
          : ['路線', '里別', '停靠地點', '抵達時間', '清運星期'],
      },
    ],
  };
  const ga = analyticsTag(gaId, cityId, district);
  const mapTarget = district || city;
  const mapLinkLabel = isLiveCity(cityId)
    ? (district ? `開啟互動地圖查看${district}站點與即時 GPS 位置` : `開啟互動地圖查看${city}垃圾車即時動態與 GPS 位置`)
    : `開啟互動地圖搜尋${mapTarget}（依班表預估車輛位置）`;
  const mainHtml = `<h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p><p><a href="${origin}/?q=${encodeURIComponent(mapTarget)}" data-open-map>${escapeHtml(mapLinkLabel)}</a></p><p>頁面建置日期：<time datetime="${buildDate}">${buildDate}</time>（非資料更新日期）。時間為台灣時間，依政府開放資料整理；實際清運請以當地清潔隊公告為準。來源未提供星期不代表每日清運。</p>${body}`;
  return renderDocument(path, title, description, crumbs, jsonLd, mainHtml, ga);
}

export interface CityLiveSummary {
  cityId: City;
  displayName: string;
  districtCount: number;
  stopCount: number;
  coverage: WeekdayCoverage;
}

export function renderLivePage(
  cities: CityLiveSummary[],
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const path = '/live/';
  const liveCities = cities.filter(c => isLiveCity(c.cityId));
  const estimatedCities = cities.filter(c => !isLiveCity(c.cityId));
  const liveNames = liveCities.map(c => c.displayName).join('、');
  const estimatedNames = estimatedCities.map(c => c.displayName).join('、');
  const title = '垃圾車即時動態查詢｜各縣市即時 GPS 與班表預估說明';
  const description = `查詢台灣各縣市垃圾車即時動態與位置：${liveNames}支援官方即時 GPS 追蹤（每 30 秒更新）；${estimatedNames}依時刻表提供班表預估位置與各縣市休息日整理。`;
  const crumbs = [{ name: '垃圾車地圖', path: '/' }, { name: '即時動態', path }];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((crumb, index) => ({
          '@type': 'ListItem', position: index + 1, name: crumb.name, item: origin + crumb.path,
        })),
      },
      {
        '@type': 'WebPage',
        name: title,
        url: origin + path,
        description,
        inLanguage: 'zh-TW',
        isPartOf: { '@id': `${origin}/#website` },
      },
    ],
  };
  const liveList = liveCities.map(c => {
    const unit = c.displayName.endsWith('縣') ? '鄉鎮市' : '區';
    const dataset = isLiveCity(c.cityId) ? LIVE_SOURCES[c.cityId].dataset : '';
    return `<li><strong>${escapeHtml(c.displayName)}</strong>：<a href="${origin}/?q=${encodeURIComponent(c.displayName)}" data-open-map>開啟互動地圖查看即時 GPS</a> · <a href="/${c.cityId}/">${escapeHtml(c.displayName)}時間表（${c.districtCount} ${unit}）</a>${dataset ? ` · <a href="${dataset}">官方開放資料</a>` : ''}</li>`;
  }).join('');
  const estimatedList = estimatedCities.map(c => {
    const unit = c.displayName.endsWith('縣') ? '鄉鎮市' : '區';
    return `<li><strong>${escapeHtml(c.displayName)}</strong>：<a href="${origin}/?q=${encodeURIComponent(c.displayName)}" data-open-map>開啟互動地圖（班表預估）</a> · <a href="/${c.cityId}/">${escapeHtml(c.displayName)}時間表（${c.districtCount} ${unit}）</a></li>`;
  }).join('');
  const rows = cities.map(c => {
    const status = isLiveCity(c.cityId) ? '官方即時 GPS（無訊號時退回班表預估）' : '班表預估（非即時 GPS）';
    return `<tr><td>${escapeHtml(c.displayName)}</td><td>${escapeHtml(status)}</td><td>${escapeHtml(describeRestDaysShort(c.coverage))}</td><td><a href="${origin}/?q=${encodeURIComponent(c.displayName)}" data-open-map>地圖</a> · <a href="/${c.cityId}/">時間表</a></td></tr>`;
  }).join('');
  const quickLinks = liveCities
    .map(c => `<a href="${origin}/?q=${encodeURIComponent(c.displayName)}" data-open-map>查看${escapeHtml(c.displayName)}即時 GPS</a>`)
    .join(' · ');
  const mainHtml = [
    '<h1>垃圾車即時動態與位置查詢</h1>',
    `<p>${escapeHtml(description)}</p>`,
    `<p><a href="${origin}/" data-open-map>開啟互動垃圾車地圖</a>${quickLinks ? ` · ${quickLinks}` : ''}</p>`,
    `<section><h2>支援即時 GPS 追蹤的縣市（${escapeHtml(liveNames)}）</h2><p>${escapeHtml(liveNames)}由市政府開放資料平台提供垃圾車即時 GPS 座標。在互動地圖移動至該縣市範圍時，系統每 30 秒自動更新一次，僅顯示最近 10 分鐘內回報的車輛；若某條路線當下沒有即時 GPS 訊號，地圖會自動改以「班表預估」標示。</p><ul>${liveList}</ul></section>`,
    `<section><h2>依班表預估位置的縣市（${escapeHtml(estimatedNames)}）</h2><p>${escapeHtml(estimatedNames)}目前在本站尚未提供垃圾車即時 GPS 位置（高雄市、桃園市、新竹市、基隆市雖有官方動態查詢系統但尚未接入本站；其餘縣市目前未公開可供查詢的即時 GPS 資料）。互動地圖上這些縣市的車輛位置皆依公開時刻表推算，一律以空心虛線圖示並標註「班表預估」，不會標示為即時位置；實際抵達時間請以現場與當地清潔隊公告為準。</p><ul>${estimatedList}</ul></section>`,
    `<section><h2>各縣市動態支援與休息日總覽（今天有垃圾車嗎）</h2><p>以下依各縣市公開班表資料整理主要清運日與停收日；開啟互動地圖後，今日停收的站點會自動灰階顯示。</p><div class="table-scroll" role="region" aria-label="各縣市垃圾車動態與休息日總覽" tabindex="0"><table><caption>各縣市垃圾車動態來源與休息日整理</caption><thead><tr><th scope="col">縣市</th><th scope="col">地圖車輛動態</th><th scope="col">清運與休息日</th><th scope="col">查詢入口</th></tr></thead><tbody>${rows}</tbody></table></div></section>`,
    `<section><h2>如何在互動地圖查看垃圾車動態</h2><ol><li>開啟<a href="${origin}/" data-open-map>互動垃圾車地圖</a>，選擇縣市、使用定位或輸入行政區與路名搜尋。</li><li>點選附近停靠站，再按「查看路線」，即可檢視整條路線的停靠站順序與目前車輛位置。</li><li>留意標籤說明：標示「即時 GPS」代表官方即時回報位置（僅${escapeHtml(liveNames)}）；標示「班表預估」則為依時刻表推算的預估位置。</li></ol></section>`,
    `<p>頁面建置日期：<time datetime="${buildDate}">${buildDate}</time>（非資料更新日期）。時間為台灣時間，實際清運請以當地清潔隊公告為準。</p>`,
  ].join('');
  return renderDocument(path, title, description, crumbs, jsonLd, mainHtml, analyticsTag(gaId));
}

// ---------------------------------------------------------------------------
// Street trash bins (/bins/): "台北 垃圾桶" is a common search with no good answer, and the
// city's open data lists every pedestrian bin. One hub, one page per city with data, one per
// district. Bins are linked into the map with ?bins=1 (the layer is off by default).
// ---------------------------------------------------------------------------

const BINS_DATASET = 'https://data.gov.tw/dataset/121355';
const BINS_FILE = '/taipei-street-bins.json';

/** The interactive map centred on a bin (or an area), with the bin layer switched on. */
export function binMapUrl(lat: number, lng: number, zoom = 18): string {
  return `${origin}/?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}&zoom=${zoom}&bins=1`;
}

function centroid(bins: StreetBin[]): { lat: number; lng: number } {
  const lat = bins.reduce((sum, bin) => sum + bin.lat, 0) / bins.length;
  const lng = bins.reduce((sum, bin) => sum + bin.lng, 0) / bins.length;
  return { lat, lng };
}

const binsCrumbs = (cityId?: City, district?: string) => {
  const crumbs = [{ name: '垃圾車地圖', path: '/' }, { name: '公共垃圾桶', path: '/bins/' }];
  if (cityId) crumbs.push({ name: cityRegistry.getAdapter(cityId).displayName, path: `/bins/${cityId}/` });
  if (cityId && district) crumbs.push({ name: district, path: `/bins/${cityId}/${districtSlugs[cityId][district]}/` });
  return crumbs;
};

const breadcrumbLd = (crumbs: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: origin + crumb.path })),
});

function binsDatasetLd(name: string, description: string, path: string, place: string) {
  return {
    '@type': 'Dataset', name, description, url: origin + path, inLanguage: 'zh-TW', spatialCoverage: place,
    isBasedOn: [BINS_DATASET, origin + BINS_FILE],
    license: 'https://data.gov.tw/license',
    variableMeasured: ['行政區', '地址', '經緯度', '場域清潔箱數量'],
  };
}

/** "45 個行人專用清潔箱與 18 處場域", or just the venues where a district has no street bins (北投區) */
export function binCountLabel(bins: StreetBin[]): string {
  const street = bins.filter(bin => bin.kind === 'street').length;
  const venues = bins.length - street;
  if (!street) return `${venues} 處捷運站、公園等場域清潔箱`;
  return venues ? `${street} 個行人專用清潔箱與 ${venues} 處場域` : `${street} 個行人專用清潔箱`;
}

const BIN_RULES = '路邊的行人專用清潔箱只收行人隨手產生的小型垃圾；嚴禁投入家用垃圾，違者依清潔箱標示最高可處新臺幣 6,000 元罰鍰。家用垃圾請使用專用垃圾袋，交給垃圾車。';

function binTable(bins: StreetBin[], caption: string): string {
  const rows = [...bins].sort((a, b) => collator.compare(a.address, b.address))
    .map(bin => `<tr><td>${escapeHtml(bin.address)}</td><td><a href="${escapeHtml(binMapUrl(bin.lat, bin.lng))}" data-open-map>在地圖上查看</a></td></tr>`)
    .join('');
  return `<div class="table-scroll" role="region" aria-label="${escapeHtml(caption)}" tabindex="0"><table><caption>${escapeHtml(caption)}</caption><thead><tr><th scope="col">清潔箱位置</th><th scope="col">地圖</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function venueTable(venues: StreetBin[], caption: string, withDistrict: boolean): string {
  const rows = [...venues].sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || collator.compare(a.address, b.address))
    .map(venue => `<tr><td>${escapeHtml(venue.address)}</td>${withDistrict ? `<td>${escapeHtml(venue.district)}</td>` : ''}<td>${venue.count ?? '未提供'}</td><td><a href="${escapeHtml(binMapUrl(venue.lat, venue.lng, 17))}" data-open-map>在地圖上查看</a></td></tr>`)
    .join('');
  return `<div class="table-scroll" role="region" aria-label="${escapeHtml(caption)}" tabindex="0"><table><caption>${escapeHtml(caption)}</caption><thead><tr><th scope="col">場域</th>${withDistrict ? '<th scope="col">行政區</th>' : ''}<th scope="col">清潔箱數</th><th scope="col">地圖</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const buildNote = () => `<p>頁面建置日期：<time datetime="${buildDate}">${buildDate}</time>（非資料更新日期）。資料來源：<a href="${BINS_DATASET}">臺北市行人專用清潔箱（政府資料開放平臺）</a>；清潔箱可能因施工或調整而移除，請以現場為準。</p>`;

export function renderBinsDistrictPage(
  cityId: City,
  district: string,
  bins: StreetBin[],
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const city = cityRegistry.getAdapter(cityId).displayName;
  const place = `${city}${district}`;
  const slug = districtSlugs[cityId][district];
  const path = `/bins/${cityId}/${slug}/`;
  const street = bins.filter(bin => bin.kind === 'street');
  const venues = bins.filter(bin => bin.kind === 'venue');
  const venueBins = venues.reduce((sum, venue) => sum + (venue.count ?? 0), 0);
  const title = `${district}垃圾桶位置｜${place} ${binCountLabel(bins)}地圖`;
  const listed = [
    street.length ? ` ${street.length} 個環保局設置的行人專用清潔箱地址` : '',
    venues.length ? `捷運站、公園等 ${venues.length} 處場域的 ${venueBins} 個清潔箱` : '',
  ].filter(Boolean).join('，以及');
  const description = `${place}哪裡有垃圾桶？列出${listed}，可直接在地圖上查看位置與導航。清潔箱嚴禁投入家用垃圾。`;
  const crumbs = binsCrumbs(cityId, district);
  const center = centroid(bins);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd(crumbs),
      binsDatasetLd(`${place}行人專用清潔箱位置`, description, path, place),
      {
        '@type': 'ItemList', name: `${place}行人專用清潔箱`, numberOfItems: street.length,
        itemListElement: street.map((bin, index) => ({
          '@type': 'ListItem', position: index + 1,
          item: { '@type': 'Place', name: `行人專用清潔箱（${bin.address}）`, address: `${place}${bin.address}`,
            geo: { '@type': 'GeoCoordinates', latitude: bin.lat, longitude: bin.lng } },
        })),
      },
    ],
  };
  const scheduleLink = districtSlugs[cityId]?.[district]
    ? `<p>要丟家用垃圾？請看<a href="/${cityId}/${slug}/">${escapeHtml(place)}垃圾車時間表</a>。</p>`
    : '';
  const mainHtml = [
    `<h1>${escapeHtml(place)}垃圾桶位置（行人專用清潔箱）</h1>`,
    `<p>${escapeHtml(description)}</p>`,
    `<p><a href="${escapeHtml(binMapUrl(center.lat, center.lng, 15))}" data-open-map>開啟互動地圖查看${escapeHtml(district)}所有清潔箱</a></p>`,
    `<p>${escapeHtml(BIN_RULES)}</p>`,
    scheduleLink,
    street.length ? binTable(street, `${place}行人專用清潔箱（${street.length} 個）`) : '',
    venues.length
      ? `<h2>${escapeHtml(district)}捷運站、公園等場域清潔箱</h2><p>以下場域由場域管理單位自行設置清潔箱，數量為該場域內的清潔箱總數，地圖位置為場域的概略位置。</p>${venueTable(venues, `${place}場域清潔箱`, false)}`
      : '',
    `<p><a href="/bins/${cityId}/">查看${escapeHtml(city)}其他行政區的垃圾桶位置</a></p>`,
    buildNote(),
  ].join('');
  return renderDocument(path, title, description, crumbs, jsonLd, mainHtml, analyticsTag(gaId, cityId, district, 'bins_page'));
}

export function renderBinsCityPage(
  cityId: City,
  bins: StreetBin[],
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const city = cityRegistry.getAdapter(cityId).displayName;
  const path = `/bins/${cityId}/`;
  const street = bins.filter(bin => bin.kind === 'street');
  const venues = bins.filter(bin => bin.kind === 'venue');
  const byDistrict = new Map<string, StreetBin[]>();
  for (const bin of bins) byDistrict.set(bin.district, [...(byDistrict.get(bin.district) ?? []), bin]);
  const districts = [...byDistrict.entries()].sort(([a], [b]) => collator.compare(a, b));
  const top = [...districts].sort((a, b) => b[1].length - a[1].length).slice(0, 4).map(([name]) => name);
  const title = `${city}垃圾桶位置地圖｜${street.length} 個行人專用清潔箱與 ${venues.length} 處捷運站、公園清潔箱`;
  const description = `${city}垃圾桶在哪裡？依行政區查詢 ${street.length} 個環保局行人專用清潔箱（${top.join('、')}最多），以及捷運站、公園、商圈等 ${venues.length} 處場域清潔箱，可在地圖上查看位置與導航。`;
  const crumbs = binsCrumbs(cityId);
  const center = centroid(street.length ? street : bins);
  const faq = [
    [`${city}哪裡有垃圾桶？`, `${city}環保局在人行道、公車站與捷運站出入口設有 ${street.length} 個行人專用清潔箱，另有 ${venues.length} 處捷運站、公園與商圈由場域自行設置清潔箱。可依下方行政區查詢地址，或在互動地圖上找最近的清潔箱。`],
    ['清潔箱可以丟家用垃圾嗎？', BIN_RULES],
    ['捷運站有垃圾桶嗎？', `部分捷運站與公園由場域自行設置清潔箱，下方「場域清潔箱」列出 ${venues.length} 處場域與各自的清潔箱數量。`],
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbLd(crumbs),
      binsDatasetLd(`${city}行人專用清潔箱位置`, description, path, city),
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  const links = districts.map(([district, list]) => {
    return `<li><a href="/bins/${cityId}/${districtSlugs[cityId][district]}/">${escapeHtml(district)}垃圾桶位置</a>（${binCountLabel(list)}）</li>`;
  }).join('');
  const mainHtml = [
    `<h1>${escapeHtml(city)}垃圾桶位置（行人專用清潔箱）</h1>`,
    `<p>${escapeHtml(description)}</p>`,
    `<p><a href="${escapeHtml(binMapUrl(center.lat, center.lng, 13))}" data-open-map>開啟互動地圖查看${escapeHtml(city)}所有清潔箱</a>（在地圖上可用定位找最近的清潔箱）</p>`,
    `<nav aria-label="各行政區垃圾桶位置"><h2>依行政區查詢</h2><ul>${links}</ul></nav>`,
    `<section><h2>常見問題</h2>${faq.map(([q, a]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join('')}<p>家用垃圾請看<a href="/${cityId}/">${escapeHtml(city)}垃圾車時間表</a>。</p></section>`,
    `<section><h2>捷運站、公園與商圈的場域清潔箱（${venues.length} 處）</h2><p>以下場域的清潔箱由場域管理單位自行設置，數量為場域內清潔箱總數，地圖位置為場域的概略位置。</p>${venueTable(venues, `${city}場域清潔箱`, true)}</section>`,
    buildNote(),
  ].join('');
  return renderDocument(path, title, description, crumbs, jsonLd, mainHtml, analyticsTag(gaId, cityId, undefined, 'bins_page'));
}

export function renderBinsHubPage(
  cities: { cityId: City; streetCount: number; venueCount: number }[],
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const path = '/bins/';
  const names = cities.map(c => cityRegistry.getAdapter(c.cityId).displayName);
  const title = '公共垃圾桶在哪裡？路邊垃圾桶與行人清潔箱位置地圖';
  const description = cities.length
    ? `查詢台灣路邊公共垃圾桶（行人專用清潔箱）位置：目前收錄${names.join('、')}的政府開放資料，可依行政區查詢地址，或在地圖上找最近的垃圾桶。`
    : '查詢台灣路邊公共垃圾桶（行人專用清潔箱）位置。資料整理中，請稍後再來。';
  const crumbs = binsCrumbs();
  const missing = cityRegistry.getAllAdapters().filter(a => !cities.some(c => c.cityId === a.cityId)).map(a => a.displayName);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [breadcrumbLd(crumbs), { '@type': 'WebPage', name: title, url: origin + path, description, inLanguage: 'zh-TW', isPartOf: { '@id': `${origin}/#website` } }],
  };
  const list = cities.map(c => {
    const name = cityRegistry.getAdapter(c.cityId).displayName;
    return `<li><a href="/bins/${c.cityId}/">${escapeHtml(name)}垃圾桶位置</a>（${c.streetCount} 個行人專用清潔箱、${c.venueCount} 處場域）</li>`;
  }).join('');
  const mainHtml = [
    '<h1>公共垃圾桶位置查詢</h1>',
    `<p>${escapeHtml(description)}</p>`,
    cities.length ? `<ul>${list}</ul>` : '',
    `<p>${escapeHtml(BIN_RULES)}</p>`,
    missing.length ? `<p>${escapeHtml(missing.join('、'))}目前沒有公開路邊垃圾桶位置資料；知道資料來源？歡迎到 <a href="https://github.com/Yukaii/garbage/issues/52">GitHub</a> 告訴我們。各縣市的家用垃圾請看垃圾車時間表：${cityRegistry.getAllAdapters().map(a => `<a href="/${a.cityId}/">${escapeHtml(a.displayName)}</a>`).join('、')}。</p>` : '',
    `<p><a href="${origin}/?bins=1" data-open-map>開啟互動地圖</a></p>`,
  ].join('');
  return renderDocument(path, title, description, crumbs, jsonLd, mainHtml, analyticsTag(gaId, undefined, undefined, 'bins_page'));
}

/** Bins for each city that publishes them (missing files are skipped, e.g. before the first refresh). */
async function loadBins(): Promise<Map<City, StreetBin[]>> {
  const byCity = new Map<City, StreetBin[]>();
  const file = Bun.file(`public${BINS_FILE}`);
  if (await file.exists()) byCity.set('taipei', parseStreetBins(await file.json()));
  else console.warn(`Skipping /bins/taipei/: public${BINS_FILE} not published yet`);
  return byCity;
}

// One copy of the built /welcome/ page per locale, with that locale's <html lang>,
// title, description, canonical and social-card meta, so hreflang alternates are
// real self-canonical pages and link previews (LINE, KakaoTalk, X) are localized.
// The client app reads the locale from the path.
type WelcomeLocale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Put the real page, rendered in `locale`, into welcome/index.html's empty #root, so the first paint
 * is the styled page in the right language (React hydrates it) instead of an empty root.
 */
export function renderWelcomeBody(html: string, locale: WelcomeLocale): string {
  const root = /<div id="root">(?:<!--welcome-app-->)?<\/div>/;
  if (!root.test(html)) throw new Error('welcome/index.html is missing an empty <div id="root">');
  const app = renderToString(createElement(WelcomeApp, { initialLocale: locale }));
  return html.replace(root, () => `<div id="root">${app}</div>`);
}

export function localizeWelcome(html: string, locale: WelcomeLocale): string {
  const { title, description, siteName } = COPY[locale].meta;
  const url = `${origin}${localePath(locale)}`;
  const meta = (attr: string, value: string) =>
    (out: string) => {
      const pattern = new RegExp(`(<meta\\s+${attr}\\s+content=")[^"]*(")`);
      if (!pattern.test(out)) throw new Error(`welcome/index.html is missing ${attr}`);
      return out.replace(pattern, `$1${escapeHtml(value)}$2`);
    };
  const steps = [
    (out: string) => out.replace(/<html lang="[^"]*">/, `<html lang="${locale}">`),
    (out: string) => out.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`),
    (out: string) => out.replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`),
    meta('name="description"', description),
    meta('property="og:title"', title),
    meta('property="og:description"', description),
    meta('property="og:url"', url),
    meta('property="og:locale"', LOCALE_OG[locale]),
    meta('name="twitter:title"', title),
    meta('name="twitter:description"', description),
    meta('property="og:site_name"', siteName),
    // The other languages, not this page's own
    (out: string) => out.replace(
      /(?:<meta property="og:locale:alternate" content="[^"]*" \/>\s*)+/,
      `${SUPPORTED_LOCALES.filter(other => other !== locale)
        .map(other => `<meta property="og:locale:alternate" content="${LOCALE_OG[other]}" />`)
        .join('\n    ')}\n    `,
    ),
    // Structured data describes this language's page
    (out: string) => out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      url,
      description,
      inLanguage: locale,
      isPartOf: { '@id': `${origin}/#website` },
    })}</script>`),
  ];
  return renderWelcomeBody(steps.reduce((out, step) => step(out), html), locale);
}

export async function prerender(): Promise<void> {
  if (!await Bun.file('dist/index.html').exists()) throw new Error('Run vite build before prerendering.');
  const urls = ['/', '/welcome/'];
  let prerenderedPages = 0;
  let totalBytes = 0;
  const writePage = async (path: string, html: string) => {
    totalBytes += await Bun.write(`dist${path}index.html`, html);
    urls.push(path);
    prerenderedPages += 1;
  };
  const welcome = await Bun.file('dist/welcome/index.html').text();
  for (const locale of SUPPORTED_LOCALES) await writePage(localePath(locale), localizeWelcome(welcome, locale));
  // /welcome/ itself (x-default): the zh-TW page; the browser switches to the visitor's language after loading
  await Bun.write('dist/welcome/index.html', renderWelcomeBody(welcome, 'zh-TW'));
  const binsByCity = await loadBins();
  // Schedule pages link to the same district's bin page ("trash can" and "garbage truck" searches overlap)
  const binsNote = (cityId: City, district?: string) => {
    const bins = binsByCity.get(cityId);
    if (!bins) return '';
    const city = cityRegistry.getAdapter(cityId).displayName;
    if (!district) return `<p>出門在外找垃圾桶？查看<a href="/bins/${cityId}/">${escapeHtml(city)}垃圾桶位置（${bins.filter(b => b.kind === 'street').length} 個行人專用清潔箱）</a>。</p>`;
    const inDistrict = bins.filter(b => b.district === district);
    return inDistrict.length ? `<p>出門在外找垃圾桶？查看<a href="/bins/${cityId}/${districtSlugs[cityId][district]}/">${escapeHtml(district)}垃圾桶位置（${binCountLabel(inDistrict)}）</a>。</p>` : '';
  };
  const citySummaries: CityLiveSummary[] = [];
  for (const adapter of cityRegistry.getAllAdapters()) {
    const cityId = adapter.cityId as City;
    const slugs = districtSlugs[cityId];
    if (!slugs) throw new Error(`Missing district slug map for ${cityId}`);
    if (new Set(Object.values(slugs)).size !== Object.keys(slugs).length
      || Object.values(slugs).some(slug => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
      throw new Error(`Invalid or duplicate district slugs for ${cityId}`);
    }
    const source = Bun.file(`public${adapter.dataUrl}`);
    if (!await source.exists()) {
      if (cityId === 'keelung' || cityId === 'taoyuan' || cityId === 'hsinchu' || cityId === 'changhua' || cityId === 'yunlin') {
        console.warn(`Skipping ${cityId}: ${source.name} not published yet`);
        continue;
      }
      throw new Error(`Missing ${source.name}. Run bun run dump-data first.`);
    }
    // Reuse the adapters' unwrapping and field mapping directly on local files.
    // Aggregate all weekdays here, bypassing the browser's today-only filtering.
    const stops = aggregateStops(adapter.preprocessData(await source.json()).map(point => adapter.mapToUnified(point)));
    if (!stops.length) throw new Error(`No stops for ${cityId}`);
    const cityCoverage = summarizeWeekdayCoverage(stops);
    const districts = new Map<string, UnifiedTrashCollectionPoint[]>();
    for (const stop of stops) {
      if (!Object.hasOwn(slugs, stop.district)) throw new Error(`Missing ${cityId} slug for ${stop.district}`);
      if (!districts.has(stop.district)) districts.set(stop.district, []);
      districts.get(stop.district)!.push(stop);
    }
    const entries = [...districts.entries()].sort(([a], [b]) => collator.compare(a, b));
    for (const [district, points] of entries) {
      const districtCoverage = summarizeWeekdayCoverage(points);
      await writePage(`/${cityId}/${slugs[district]}/`, renderSchedulePage(cityId, district,
        `${districtStatusNote(cityId, adapter.displayName, `${adapter.displayName}${district}`, districtCoverage)}${binsNote(cityId, district)}<p>共 ${points.length} 筆停靠時段；同站不同路線或時間分列，重複星期與清運類型合併顯示。</p>${table(points, `${adapter.displayName}${district}停靠點時間表`)}`));
    }
    const links = entries.map(([district, points]) => `<li><a href="/${cityId}/${slugs[district]}/">${escapeHtml(district)}垃圾車時間表</a>（${points.length} 筆）</li>`).join('');
    // City indexes preview one actual stop per district; the complete tables live
    // on district pages, avoiding a second city-wide copy of every stop.
    const preview = entries.map(([district, points]) => ({ ...points[0], location: `${district}：${points[0].location}` }));
    const unit = adapter.displayName.endsWith('縣') ? '鄉鎮市' : '行政區';
    await writePage(`/${cityId}/`, renderSchedulePage(cityId, undefined,
      `${cityStatusSection(cityId, adapter.displayName, cityCoverage)}${binsNote(cityId)}<p>收錄 ${entries.length} 個${unit}、${stops.length} 筆停靠時段。以下僅列出來源有資料的${unit}。</p><nav aria-label="${unit}時間表"><ul>${links}</ul></nav>${table(preview, `各${unit}停靠點預覽（每${unit === '鄉鎮市' ? '鄉鎮市' : '區'}一筆，完整時間表請點選${unit}）`)}`,
      cityMeta(cityId, adapter.displayName, entries.map(([district, points]) => [district, points.length]), cityCoverage)));
    citySummaries.push({
      cityId,
      displayName: adapter.displayName,
      districtCount: entries.length,
      stopCount: stops.length,
      coverage: cityCoverage,
    });
    console.log(`${cityId}: ${entries.length} districts, ${stops.length} aggregated visits`);
  }
  await writePage('/live/', renderLivePage(citySummaries));
  const binSummaries: { cityId: City; streetCount: number; venueCount: number }[] = [];
  for (const [cityId, bins] of binsByCity) {
    const slugs = districtSlugs[cityId];
    const districts = new Map<string, StreetBin[]>();
    for (const bin of bins) {
      if (!Object.hasOwn(slugs, bin.district)) throw new Error(`Missing ${cityId} slug for bin district ${bin.district}`);
      districts.set(bin.district, [...(districts.get(bin.district) ?? []), bin]);
    }
    for (const [district, list] of districts) await writePage(`/bins/${cityId}/${slugs[district]}/`, renderBinsDistrictPage(cityId, district, list));
    await writePage(`/bins/${cityId}/`, renderBinsCityPage(cityId, bins));
    const streetCount = bins.filter(bin => bin.kind === 'street').length;
    binSummaries.push({ cityId, streetCount, venueCount: bins.length - streetCount });
    console.log(`bins ${cityId}: ${districts.size} districts, ${bins.length} bins and venues`);
  }
  await writePage('/bins/', renderBinsHubPage(binSummaries));
  await Bun.write('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(path => `<url><loc>${origin}${path}</loc><lastmod>${buildDate}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  console.log(`Prerendered ${prerenderedPages} pages (${(totalBytes / 1024 / 1024).toFixed(2)} MiB HTML); sitemap contains ${urls.length} URLs.`);
}

if (import.meta.main) await prerender();
