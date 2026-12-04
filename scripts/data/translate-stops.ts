/**
 * Writes public/i18n/<city>.json: English for each city's stop locations, villages, districts and
 * route names, from Chunghwa Post's official road and district tables (scripts/i18n/post-tables.json)
 * plus rules. Anything not fully understood is left out, so the app shows the Chinese.
 * Run by scripts/dump-data.sh after the city files are in public/.
 */
import { mkdir } from 'node:fs/promises';
import { setDataBaseUrl } from '../../src/cities/adapters/BaseAdapter';
import { cityRegistry } from '../../src/cities/cityRegistry';
import type { StopTranslations } from '../../src/i18n/stopTranslations';
import { buildTables, translateLocation } from '../i18n/translateLocation';
import { translateRoute, translateVillage } from '../i18n/translateNames';

const post = await Bun.file(new URL('../i18n/post-tables.json', import.meta.url)).json();
const tables = buildTables(post.roads, post.districts.map(([zh, en]: [string, string]) => ({ zh, en })));

setDataBaseUrl(`file://${process.cwd()}/public`);
await mkdir('public/i18n', { recursive: true });

for (const adapter of cityRegistry.getAllAdapters()) {
  if (!await Bun.file(`public${adapter.dataUrl}`).exists()) {
    console.warn(`translate-stops: skipping ${adapter.cityId}, no data file`);
    continue;
  }
  const points = await adapter.fetchData({ allDays: true });
  const out: StopTranslations = { locations: {}, villages: {}, districts: {}, routes: {} };
  let locations = 0;
  let translated = 0;
  for (const point of points) {
    if (!(point.location in out.locations) && point.location) {
      locations++;
      const { en } = translateLocation(point.location, tables);
      if (en) {
        out.locations[point.location] = en;
        translated++;
      }
    }
    if (point.village && !(point.village in out.villages)) {
      const village = translateVillage(point.village, tables);
      if (village) out.villages[point.village] = village.en;
    }
    if (point.district && !(point.district in out.districts)) {
      const district = tables.districts.get(point.district);
      if (district) out.districts[point.district] = district;
    }
    if (point.route && !(point.route in out.routes)) {
      const route = translateRoute(point.route, tables);
      if (route) out.routes[point.route] = route;
    }
  }
  await Bun.write(`public/i18n/${adapter.cityId}.json`, JSON.stringify(out));
  console.log(
    `translate-stops: ${adapter.cityId} locations ${translated}/${locations} (${((100 * translated) / Math.max(1, locations)).toFixed(1)}%), villages ${Object.keys(out.villages).length}, districts ${Object.keys(out.districts).length}, routes ${Object.keys(out.routes).length}`,
  );
}
