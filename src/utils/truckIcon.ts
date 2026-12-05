import type { Map as MapLibreMap } from 'maplibre-gl';

/** Lucide's "truck" icon (24×24, stroke-based), the same one the route view uses. */
const TRUCK_PATHS = [
  'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2',
  'M15 18H9',
  'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14',
];

/** Map images for the overview's truck dots: white on the live (green) dot, green on the estimate (white) dot. */
export const TRUCK_ICONS = { 'truck-white': '#ffffff', 'truck-green': '#16a34a' } as const;

const PIXEL_RATIO = 2;
const SIZE = 14; // CSS pixels

function draw(color: string): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * PIXEL_RATIO;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale((SIZE * PIXEL_RATIO) / 24, (SIZE * PIXEL_RATIO) / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of TRUCK_PATHS) ctx.stroke(new Path2D(path));
  for (const cx of [7, 17]) {
    ctx.beginPath();
    ctx.arc(cx, 18, 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Draw the truck icons when a layer first asks for them. A style reload (dark/light, satellite)
 * drops added images, and the resolver brings them back the same way. (MapLibre 6 resolves
 * missing images here; a `styleimagemissing` listener is too late for the current request.)
 * Returns the cleanup.
 */
export function registerTruckIcons(map: MapLibreMap): () => void {
  map.setMissingStyleImageResolver(id => {
    if (!(id in TRUCK_ICONS) || map.hasImage(id)) return;
    const image = draw(TRUCK_ICONS[id as keyof typeof TRUCK_ICONS]);
    if (image) map.addImage(id, image, { pixelRatio: PIXEL_RATIO });
  });
  return () => {
    map.setMissingStyleImageResolver(null);
  };
}
