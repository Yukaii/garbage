import { pinyin } from 'pinyin-pro';
import type { PostTables } from './translateLocation';

/**
 * Hanyu Pinyin for a place name, written the way Taiwan romanises names: syllables run together,
 * capitalised, with an apostrophe before a syllable starting with a, o or e (Chang'an).
 */
export function romanize(name: string): string {
  const syllables = pinyin(name, { toneType: 'none', type: 'array', v: true }) as string[];
  const joined = syllables
    .map((syllable, index) => (index > 0 && /^[aoe]/.test(syllable) ? `'${syllable}` : syllable))
    .join('');
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/**
 * The official spelling of a bare place name when the road table has it (重慶 → 重慶路 →
 * Chongqing), which also gets polyphonic characters right; otherwise Pinyin.
 */
function placeName(name: string, tables: PostTables): { en: string; official: boolean } {
  for (const suffix of ['', '路', '街', '大道']) {
    const road = tables.roads.get(name + suffix);
    if (!road) continue;
    const bare = road.replace(/\s+(?:\d+(?:st|nd|rd|th)\s+)?(?:[NSEW]\.\s+)?(?:Rd|St|Blvd|Ave)\.$/, '').trim();
    if (bare && !/\s/.test(bare)) return { en: bare, official: true };
  }
  return { en: romanize(name), official: false };
}

/** 東山里 → Dongshan Vil., 頂番村 → Dingfan Vil. */
export function translateVillage(village: string, tables: PostTables): { en: string; official: boolean } | null {
  const match = village.match(/^(.+?)(里|村)$/);
  if (!match || !/^[一-鿿]+$/.test(match[1])) return null;
  const { en, official } = placeName(match[1], tables);
  return { en: `${en} Vil.`, official };
}

/**
 * Route names only in Taipei's "place name-number" form (天母-1 → Tianmu-1). Other cities' route
 * names are licence plates (already Latin), codes with words (A01路線下午) or descriptions
 * (和美鎮 B定點(週一至週六)), which romanisation would turn into nonsense; they stay Chinese.
 */
export function translateRoute(route: string, tables: PostTables): string | null {
  const match = route.trim().match(/^([\u4e00-\u9fff]{1,4})[-－](\d+)$/);
  if (!match) return null;
  const [, name, number] = match;
  return `${placeName(name, tables).en}-${number}`;
}
