import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Base-map colours. CARTO's Positron and Dark Matter are greyscale, the same family as the app's
 * neutral panels, so cards and controls blended into the map. Tinting the map (ground, water,
 * parks, buildings, roads) makes the neutral UI read as a separate layer, while the coloured
 * status pins stay the strongest marks on screen.
 */
export interface MapPalette {
  background: string;
  residential: string;
  park: string;
  water: string;
  building: string;
  roadMinor: string;
  roadMajor: string;
  roadCase: string;
}

/** Slate: a cool blue-grey ground, away from the yellow/green/grey status colours of the pins. */
export const MAP_PALETTE: { light: MapPalette; dark: MapPalette } = {
  light: {
    background: '#e8edf1',
    residential: 'rgba(214, 222, 229, 0.6)',
    park: '#d4e5d2',
    water: '#b5d0e2',
    building: '#dfe5ea',
    roadMinor: '#ffffff',
    roadMajor: '#ffffff',
    roadCase: '#cbd4dc',
  },
  dark: {
    background: '#18202a',
    residential: 'rgba(10, 14, 20, 0.25)',
    park: '#1a2a24',
    water: '#0d2131',
    building: '#222c38',
    roadMinor: '#283341',
    roadMajor: '#384559',
    roadCase: '#121820',
  },
};

const PARK_LAYERS = new Set(['landcover', 'park_national_park', 'park_nature_reserve', 'landuse']);
const MAJOR_ROAD = /_(sec|pri|trunk|mot)_/;

/** Recolour the CARTO style's ground, water, parks, buildings and roads. Other styles are left alone. */
export function applyMapPalette(map: MapLibreMap, palette: MapPalette): void {
  const layers = map.getStyle()?.layers;
  if (!layers) return;
  for (const layer of layers) {
    const { id } = layer;
    const set = (property: Parameters<MapLibreMap['setPaintProperty']>[1], value: string) => {
      try {
        map.setPaintProperty(id, property, value);
      } catch {
        // Layer types we don't recognise keep CARTO's colour
      }
    };
    if (layer.type === 'background') set('background-color', palette.background);
    else if (layer.type === 'fill' && PARK_LAYERS.has(id)) set('fill-color', palette.park);
    else if (layer.type === 'fill' && id === 'landuse_residential') set('fill-color', palette.residential);
    else if (layer.type === 'fill' && id === 'water') set('fill-color', palette.water);
    else if (layer.type === 'line' && id === 'waterway') set('line-color', palette.water);
    else if (layer.type === 'fill' && id.startsWith('building')) {
      set('fill-color', palette.building);
      if (id === 'building-top') set('fill-outline-color', palette.building);
    } else if (layer.type === 'line' && /^(road|bridge|tunnel)_/.test(id)) {
      if (id.endsWith('_case') || id.includes('_case_')) set('line-color', palette.roadCase);
      else if (id.includes('_fill')) set('line-color', MAJOR_ROAD.test(`${id}_`) ? palette.roadMajor : palette.roadMinor);
    }
  }
}
