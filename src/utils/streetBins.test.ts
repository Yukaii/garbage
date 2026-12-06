import { describe, expect, test } from 'bun:test';
import { parseStreetBins, streetBinsGeoJson } from './streetBins';

describe('parseStreetBins', () => {
  const rows = [
    { 行政區: '士林區', 地址: '士東路180號對面', 經度: 121.532, 緯度: 25.1126, 備註: '嚴禁投入家用垃圾', kind: 'street' as const },
    { 行政區: '士林區', 地址: '劍潭捷運站', 經度: 121.5249, 緯度: 25.0847, 備註: '7處', kind: 'venue' as const },
    { 行政區: '中山區', 地址: '壞資料', 經度: 'x', 緯度: 25, kind: 'street' as const },
    { 行政區: '大同區', 地址: '零座標', 經度: 0, 緯度: 25.066, kind: 'street' as const },
    { 行政區: '大同區', 地址: '空座標', 經度: '', 緯度: 25.066, kind: 'street' as const },
  ];

  test('reads venue counts, keeps street notes, drops rows without coordinates', () => {
    const bins = parseStreetBins(rows);
    expect(bins.map(b => [b.id, b.kind, b.count, b.note])).toEqual([
      [0, 'street', undefined, '嚴禁投入家用垃圾'],
      [1, 'venue', 7, '7處'],
    ]);
  });

  test('GeoJSON carries what the layer styles on', () => {
    const geojson = streetBinsGeoJson(parseStreetBins(rows));
    expect(geojson.features[1]).toEqual({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [121.5249, 25.0847] },
      properties: { id: 1, kind: 'venue', count: 7 },
    });
  });
});
