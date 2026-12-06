/**
 * Chinese stop locations → English, the way Taiwan writes addresses in English (Chunghwa Post
 * style: "No. 42, Sec. 7, Zhongshan N. Rd."), using the official road and district name tables.
 * Rule-based only: a location is translated when every part of it is understood, otherwise it's
 * left in Chinese (landmarks such as temples and community centres stay untranslated).
 */

export interface PostTables {
  /** Chinese road name → English, e.g. 中山北路 → Zhongshan N. Rd. */
  roads: Map<string, string>;
  /** Chinese district (with or without its city) → English district, e.g. 士林區 → Shilin Dist. */
  districts: Map<string, string>;
}

export interface LocationTranslation {
  /** English, or null when part of the location couldn't be understood. */
  en: string | null;
  /** Why it wasn't translated, for the coverage report. */
  reason?: 'no-road' | 'leftover';
  leftover?: string;
}

const CITY = /^(?:臺北市|台北市|新北市|基隆市|桃園市|新竹市|臺中市|台中市|高雄市|彰化縣|雲林縣)/;
const DIGITS = '０１２３４５６７８９';
const CN_DIGITS: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/** Full-width digits → ASCII; also normalises 台 → 臺 variants the post tables don't use. */
function normalise(text: string): string {
  return text
    .replace(/[０-９]/g, d => String(DIGITS.indexOf(d)))
    .replace(/[－—–]/g, '-')
    .replace(/\s+/g, '')
    .replace(/^[^：:]{1,6}[：:]/, '') // labels such as 停整點：
    .trim();
}

/** 七 → 7, 十二 → 12, 二十 → 20, 7 → 7. */
export function parseNumber(text: string): number | null {
  if (/^\d+$/.test(text)) return Number(text);
  if (!/^[零〇一二三四五六七八九十]+$/.test(text)) return null;
  if (text === '十') return 10;
  const [tens, ones] = text.includes('十') ? text.split('十') : ['', text];
  const t = text.includes('十') ? (tens ? CN_DIGITS[tens] : 1) : 0;
  const o = ones ? CN_DIGITS[ones] ?? 0 : 0;
  return t * 10 + o;
}

const ORDINAL_SECTION = (n: number) => `Sec. ${n}`;

/** Where the stop is relative to the address: 前, 對面, 旁… */
const POSITIONS: [RegExp, string][] = [
  [/^斜對面$/, 'Diagonally opposite'],
  [/^(?:口對面|巷口對面)$/, 'Opposite the entrance of'],
  [/^(?:對面|對側)$/, 'Opposite'],
  [/^(?:前面|前方|前)$/, 'In front of'],
  [/^(?:旁邊|旁側|旁)$/, 'Next to'],
  [/^(?:附近|周邊)$/, 'Near'],
  [/^(?:後面|後方|後)$/, 'Behind'],
  [/^(?:口|路口|巷口|弄口|門口)$/, 'At the entrance of'],
  [/^(?:底|巷底|弄底|盡頭)$/, 'At the end of'],
  [/^(?:內|巷內|弄內)$/, 'Inside'],
  [/^(?:邊|側)$/, 'Beside'],
  [/^東側$/, 'East side of'],
  [/^西側$/, 'West side of'],
  [/^南側$/, 'South side of'],
  [/^北側$/, 'North side of'],
  [/^(?:迴轉|迴轉處|迴轉道)$/, 'U-turn point at'],
  [/^(?:沿線|全線|沿街收運)$/, 'Along'],
];

interface Parsed {
  road: string;
  section?: number;
  lane?: string;
  alley?: string;
  number?: string;
  rest: string;
}

/** Longest road name in the table that starts at the beginning of `text`. */
function matchRoad(text: string, roads: Map<string, string>): string | null {
  for (let length = Math.min(text.length, 10); length >= 2; length--) {
    const candidate = text.slice(0, length);
    if (roads.has(candidate)) return candidate;
    const variant = candidate.replace(/台/g, '臺');
    if (variant !== candidate && roads.has(variant)) return variant;
  }
  return null;
}

function parseAddress(text: string, tables: PostTables): Parsed | null {
  const road = matchRoad(text, tables.roads);
  if (!road) return null;
  let rest = text.slice(road.length);
  const parsed: Parsed = { road, rest };
  const take = (pattern: RegExp) => {
    const match = rest.match(pattern);
    if (!match) return null;
    rest = rest.slice(match[0].length);
    return match;
  };
  const section = take(/^([\d零〇一二三四五六七八九十]+)段/);
  if (section) parsed.section = parseNumber(section[1]) ?? undefined;
  const lane = take(/^(\d+(?:之\d+)?)巷/);
  if (lane) parsed.lane = lane[1].replace('之', '-');
  const alley = take(/^(\d+(?:之\d+)?)弄/);
  if (alley) parsed.alley = alley[1].replace('之', '-');
  const number = take(/^(\d+(?:[-之]\d+)?)(?:號|号)(?:之(\d+))?/);
  if (number) parsed.number = `${number[1].replace('之', '-')}${number[2] ? `-${number[2]}` : ''}`;
  parsed.rest = rest;
  return parsed;
}

function roadEnglish(parsed: Parsed, tables: PostTables): string {
  const base = tables.roads.get(parsed.road) ?? parsed.road;
  return parsed.section ? `${ORDINAL_SECTION(parsed.section)}, ${base}` : base;
}

/** "No. 42, Sec. 7, Zhongshan N. Rd." from the parsed parts, smallest unit first. */
function englishAddress(parsed: Parsed, tables: PostTables): string {
  const parts: string[] = [];
  if (parsed.number) parts.push(`No. ${parsed.number}`);
  if (parsed.alley) parts.push(`Aly. ${parsed.alley}`);
  if (parsed.lane) parts.push(`Ln. ${parsed.lane}`);
  parts.push(roadEnglish(parsed, tables));
  return parts.join(', ');
}

export function translateLocation(raw: string, tables: PostTables): LocationTranslation {
  let text = normalise(raw);
  // The city and district the stop is in are shown elsewhere on the card; drop them here
  text = text.replace(CITY, '');
  const district = text.match(/^[^\d路街道段巷弄號]{1,3}?[區鄉鎮市]/)?.[0];
  if (district && tables.districts.has(district)) text = text.slice(district.length);
  text = text.replace(/^[，,、]/, '');

  // Junctions: 中山路與民權路口 / 中山路、民權路交叉口
  const junction = text.match(/^(.+?)(?:與|和|及|、|\/)(.+?)(?:交叉口|口)$/);
  if (junction) {
    const a = parseAddress(junction[1], tables);
    // 公正街路口: the 路 belongs to 路口, not the road name
    const b = parseAddress(junction[2], tables) ?? (junction[2].endsWith('路') ? parseAddress(junction[2].slice(0, -1), tables) : null);
    if (a && b && !a.rest && !b.rest) return { en: `Junction of ${englishAddress(a, tables)} & ${englishAddress(b, tables)}` };
  }

  const parsed = parseAddress(text, tables);
  if (!parsed) return { en: null, reason: 'no-road' };
  // Trailing parenthetical notes (〈地下室旁〉, (反迴)) stay as they are, in Chinese
  const note = parsed.rest.match(/[〈(（【﹝［[][^〉)）】﹞］\]]*[〉)）】﹞］\]]$/)?.[0] ?? '';
  const rest = note ? parsed.rest.slice(0, -note.length) : parsed.rest;
  const address = englishAddress(parsed, tables);
  if (!rest) return { en: note ? `${address} ${note}` : address };
  const position = POSITIONS.find(([pattern]) => pattern.test(rest));
  if (position) {
    const en = `${position[1]} ${address}`;
    return { en: note ? `${en} ${note}` : en };
  }
  return { en: null, reason: 'leftover', leftover: rest };
}

/** Build the lookup tables from the Chunghwa Post files (see scripts/i18n/README or the data branch). */
export function buildTables(roads: [string, string][], districts: { zh: string; en: string }[]): PostTables {
  const roadMap = new Map<string, string>();
  for (const [zh, en] of roads) {
    // Section rows (中山北路一段 → Sec. 1, Zhongshan N. Rd.) are rebuilt from the base road, and
    // some roads only appear with sections, so derive the base name from them too
    const section = zh.match(/^(.+?)[零〇一二三四五六七八九十\d]+段$/);
    if (section) {
      const base = en.replace(/^Sec\.\s*\d+,\s*/, '');
      if (!roadMap.has(section[1]) && base !== en) roadMap.set(section[1], base);
      continue;
    }
    roadMap.set(zh, en);
  }
  const districtMap = new Map<string, string>();
  for (const { zh, en } of districts) {
    const short = zh.replace(CITY, '');
    const englishDistrict = en.split(',')[0].trim();
    districtMap.set(short, englishDistrict);
    districtMap.set(zh, englishDistrict);
  }
  return { roads: roadMap, districts: districtMap };
}
