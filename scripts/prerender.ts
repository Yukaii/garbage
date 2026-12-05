import { cityRegistry, type City } from '../src/cities/cityRegistry';
import type { CollectionSchedule, UnifiedTrashCollectionPoint } from '../src/types';
import { districtSlugs } from './district-slugs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { COPY, LOCALE_OG, localePath, SUPPORTED_LOCALES } from '../src/welcome/i18n';
import WelcomeApp from '../src/welcome/WelcomeApp';

const origin = 'https://garbage.yukai.dev';
const buildDate = new Date().toISOString().slice(0, 10);
const collator = new Intl.Collator('zh-TW');
const types = { garbage: '垃圾', recycling: '資源回收', foodscraps: '廚餘' } as const;
const weekdays = ['', '一', '二', '三', '四', '五', '六', '日'];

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
    const label = days.length ? days.map(day => `週${weekdays[day]}`).join('、') : '無排程';
    groups.set(label, [...(groups.get(label) ?? []), types[type]]);
  }
  return [...groups].map(([days, names]) => `${names.join('、')}：${days}`).join('；');
}

function table(points: UnifiedTrashCollectionPoint[], caption: string): string {
  return `<div class="table-scroll" role="region" aria-label="停靠點時間表" tabindex="0"><table><caption>${escapeHtml(caption)}</caption><thead><tr><th scope="col">路線／車次</th><th scope="col">里別</th><th scope="col">停靠地點</th><th scope="col">抵達時間</th><th scope="col">清運星期</th></tr></thead><tbody>${points.map(point => `<tr><td>${escapeHtml([point.team, point.route, point.carSeq === point.route ? '' : point.carSeq].filter(Boolean).join(' / '))}</td><td>${escapeHtml(point.village || '未提供')}</td><td>${escapeHtml(point.location)}</td><td>${escapeHtml(time(point.arrivalTime))}</td><td>${escapeHtml(formatSchedule(point))}</td></tr>`).join('')}</tbody></table></div>`;
}

// City indexes rank for broad queries ("新北垃圾車") but drew ~2% CTR with the
// district-page title, which repeated the city name; they now say what the page
// offers (pick a district) and name the districts with the most stops.
export function cityMeta(city: string, districts: [name: string, stops: number][]): { title: string; description: string } {
  const top = [...districts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
  // Counties (彰化縣, 雲林縣) are divided into townships, not 區.
  const unit = city.endsWith('縣') ? '鄉鎮市' : '區';
  return {
    title: `${city}垃圾車時間表｜${districts.length} ${unit}停靠點、路線與時間查詢`,
    description: `依${city.endsWith('縣') ? '鄉鎮市' : '行政區'}查詢${city}垃圾車與資源回收車時間表：${top.join('、')}等 ${districts.length} ${unit}的停靠地點、路線、里別與抵達時間。也可開啟互動地圖找附近站點。`,
  };
}

const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

// Same GA4 property as the map app so Google -> static schedule -> map stays one session.
// Skipped when VITE_GA_ID is empty; no UTM params on internal links (they reset attribution).
export function analyticsTag(gaId: string | undefined, city: City, district?: string): string {
  const id = gaId?.trim();
  if (!id) return '';
  const eventParams = district
    ? { city, district, from: 'schedule_page', transport_type: 'beacon' }
    : { city, from: 'schedule_page', transport_type: 'beacon' };
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${safeJson(id)});document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-open-map]');if(a)gtag('event','open_map',${safeJson(eventParams)});});</script>`;
}

export function renderSchedulePage(
  cityId: City,
  district: string | undefined,
  body: string,
  meta?: { title: string; description: string },
  gaId: string | undefined = process.env.VITE_GA_ID,
): string {
  const city = cityRegistry.getAdapter(cityId).displayName;
  const place = district ? `${city}${district}` : city;
  const path = `/${cityId}/${district ? `${districtSlugs[cityId][district]}/` : ''}`;
  const title = meta?.title ?? `${district || city}垃圾車時間表｜${city}垃圾車與資源回收車停靠點`;
  const description = meta?.description ?? `查詢${place}垃圾車與資源回收車停靠點、路線、里別、抵達時間及來源提供的清運星期。免 JavaScript 瀏覽時間表，也可開啟互動地圖搜尋附近站點。`;
  const crumbs = [{ name: '垃圾車地圖', path: '/' }, { name: city, path: `/${cityId}/` },
    ...(district ? [{ name: district, path }] : [])];
  const jsonLd = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem', position: index + 1, name: crumb.name, item: origin + crumb.path,
      })) },
      { '@type': 'Dataset', name: `${place}垃圾車停靠點與清運時間表`, description,
        url: origin + path, inLanguage: 'zh-TW', spatialCoverage: place,
        isBasedOn: origin + cityRegistry.getAdapter(cityId).dataUrl,
        variableMeasured: ['路線', '里別', '停靠地點', '抵達時間', '清運星期'],
      },
    ],
  };
  const ga = analyticsTag(gaId, cityId, district);
  return `<!doctype html><html lang="zh-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${origin}${path}"><link rel="alternate" type="text/plain" href="/llms.txt" title="AI 網站指南"><style>body{font:1rem/1.7 system-ui,sans-serif;color:#17212b;background:#fff;max-width:76rem;margin:auto;padding:1.25rem}a{color:#0756a0}h1{line-height:1.3}nav ul{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;padding-left:1.25rem}.table-scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.9rem}caption{text-align:left;font-weight:bold;padding:.75rem 0}th,td{border:1px solid #cbd5e1;padding:.4rem .6rem;text-align:left;vertical-align:top}th{background:#edf2f7}td:nth-child(4){white-space:nowrap}footer{margin-top:2rem}</style><script type="application/ld+json">${safeJson(jsonLd)}</script>${ga}</head><body><header><nav aria-label="麵包屑">${crumbs.map(crumb => `<a href="${crumb.path}">${escapeHtml(crumb.name)}</a>`).join(' › ')}</nav></header><main><h1>${escapeHtml(place)}垃圾車時間表</h1><p>${escapeHtml(description)}</p><p><a href="${origin}/?q=${encodeURIComponent(district || city)}" data-open-map>開啟互動地圖搜尋${escapeHtml(district || city)}</a></p><p>頁面建置日期：<time datetime="${buildDate}">${buildDate}</time>（非資料更新日期）。時間為台灣時間，依政府開放資料整理；實際清運請以當地清潔隊公告為準。來源未提供星期不代表每日清運。</p>${body}</main><footer><a href="/">互動垃圾車地圖</a> · <a href="/llms.txt">AI 網站指南（llms.txt）</a> · <a href="https://mcp.garbage.yukai.dev/mcp">唯讀 MCP 伺服器</a></footer></body></html>`;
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
      if (cityId === 'taoyuan' || cityId === 'changhua' || cityId === 'yunlin') {
        console.warn(`Skipping ${cityId}: ${source.name} not published yet`);
        continue;
      }
      throw new Error(`Missing ${source.name}. Run bun run dump-data first.`);
    }
    // Reuse the adapters' unwrapping and field mapping directly on local files.
    // Aggregate all weekdays here, bypassing the browser's today-only filtering.
    const stops = aggregateStops(adapter.preprocessData(await source.json()).map(point => adapter.mapToUnified(point)));
    if (!stops.length) throw new Error(`No stops for ${cityId}`);
    const districts = new Map<string, UnifiedTrashCollectionPoint[]>();
    for (const stop of stops) {
      if (!Object.hasOwn(slugs, stop.district)) throw new Error(`Missing ${cityId} slug for ${stop.district}`);
      if (!districts.has(stop.district)) districts.set(stop.district, []);
      districts.get(stop.district)!.push(stop);
    }
    const entries = [...districts.entries()].sort(([a], [b]) => collator.compare(a, b));
    for (const [district, points] of entries) {
      await writePage(`/${cityId}/${slugs[district]}/`, renderSchedulePage(cityId, district,
        `<p>共 ${points.length} 筆停靠時段；同站不同路線或時間分列，重複星期與清運類型合併顯示。</p>${table(points, `${adapter.displayName}${district}停靠點時間表`)}`));
    }
    const links = entries.map(([district, points]) => `<li><a href="/${cityId}/${slugs[district]}/">${escapeHtml(district)}垃圾車時間表</a>（${points.length} 筆）</li>`).join('');
    // City indexes preview one actual stop per district; the complete tables live
    // on district pages, avoiding a second city-wide copy of every stop.
    const preview = entries.map(([district, points]) => ({ ...points[0], location: `${district}：${points[0].location}` }));
    await writePage(`/${cityId}/`, renderSchedulePage(cityId, undefined,
      `<p>收錄 ${entries.length} 個行政區、${stops.length} 筆停靠時段。以下僅列出來源有資料的行政區。</p><nav aria-label="行政區時間表"><ul>${links}</ul></nav>${table(preview, '各行政區停靠點預覽（每區一筆，完整時間表請點選行政區）')}`,
      cityMeta(adapter.displayName, entries.map(([district, points]) => [district, points.length]))));
    console.log(`${cityId}: ${entries.length} districts, ${stops.length} aggregated visits`);
  }
  await Bun.write('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(path => `<url><loc>${origin}${path}</loc><lastmod>${buildDate}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  console.log(`Prerendered ${prerenderedPages} pages (${(totalBytes / 1024 / 1024).toFixed(2)} MiB HTML); sitemap contains ${urls.length} URLs.`);
}

if (import.meta.main) await prerender();
