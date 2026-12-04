import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl';
import type { Locale } from '../i18n/locales';

/**
 * Label fields to try per locale, in order. The CARTO vector tiles (OpenStreetMap names) carry
 * `name:zh-Hant`, `name:en`, `name:ja` and `name:ko` for most places and many streets; `name`
 * is the local (Chinese) name. Japanese readers can read the kanji, so ja falls back to it;
 * ko tries English before Chinese.
 */
const NAME_FIELDS: Record<Locale, string[]> = {
  'zh-TW': ['name:zh-Hant', 'name'],
  en: ['name:en', 'name'],
  ja: ['name:ja', 'name'],
  ko: ['name:ko', 'name:en', 'name'],
};

export function labelExpression(locale: Locale): ExpressionSpecification {
  return ['coalesce', ...NAME_FIELDS[locale].map(field => ['get', field] as ExpressionSpecification)];
}

/** Whether a layer's label shows a place/street name (not e.g. a house number). */
function isNameLabel(textField: unknown): boolean {
  return JSON.stringify(textField ?? null).includes('"name');
}

/**
 * Point every name label in the current style at the locale's names. Raster styles (the
 * satellite view's Esri labels) have no symbol layers and are left alone.
 */
export function localizeMapLabels(map: MapLibreMap, locale: Locale): void {
  const style = map.getStyle();
  if (!style?.layers) return;
  const expression = labelExpression(locale);
  for (const layer of style.layers) {
    if (layer.type !== 'symbol' || !isNameLabel(layer.layout?.['text-field'])) continue;
    map.setLayoutProperty(layer.id, 'text-field', expression);
  }
}
