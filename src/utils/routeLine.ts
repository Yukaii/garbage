/**
 * Placing the truck on the road-following route line (Valhalla geometry) instead of on a
 * straight line between two stops, which cuts corners wherever the road bends.
 */

type LngLat = [number, number];

/** Approximate ground distance in metres (equirectangular; fine at city scale). */
export function metres([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const toRad = Math.PI / 180;
  const x = (lng2 - lng1) * toRad * Math.cos(((lat1 + lat2) / 2) * toRad);
  const y = (lat2 - lat1) * toRad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

export interface StopSnap {
  /** Index of the line vertex the stop sits at. */
  vertex: number;
  /** Distance from the stop to that vertex, in metres. */
  distance: number;
}

/** A stop can sit this much further from a pass than from the line's closest pass and still count as on it. */
const PASS_TOLERANCE_M = 30;

/**
 * Match each stop (in driving order) to a vertex on the line, never going backwards, so a route
 * that passes the same street twice matches each visit to the right pass: the earliest pass
 * that is about as close as the closest one ahead.
 */
export function snapStopsToLine(line: LngLat[], stops: LngLat[]): StopSnap[] {
  const snaps: StopSnap[] = [];
  let from = 0;
  for (const stop of stops) {
    let best = Infinity;
    const distances: number[] = [];
    for (let i = from; i < line.length; i++) {
      distances[i] = metres(stop, line[i]);
      if (distances[i] < best) best = distances[i];
    }
    if (best === Infinity) {
      snaps.push({ vertex: from, distance: Infinity });
      continue;
    }
    let vertex = from;
    while (distances[vertex] > best + PASS_TOLERANCE_M) vertex++;
    snaps.push({ vertex, distance: distances[vertex] });
    from = vertex;
  }
  return snaps;
}

/** The point `ratio` of the way (by distance) along the line from vertex `a` to vertex `b`. */
export function pointAlong(line: LngLat[], a: number, b: number, ratio: number): LngLat {
  if (b <= a) return line[a];
  let total = 0;
  for (let i = a; i < b; i++) total += metres(line[i], line[i + 1]);
  let remaining = Math.min(1, Math.max(0, ratio)) * total;
  for (let i = a; i < b; i++) {
    const step = metres(line[i], line[i + 1]);
    if (remaining <= step && step > 0) {
      const t = remaining / step;
      return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t];
    }
    remaining -= step;
  }
  return line[b];
}

/** Stops further than this from every line are treated as not on it (straight-line fallback). */
const MAX_SNAP_M = 150;

/**
 * Where the truck is between stops `from` and `to`, `ratio` of the way, along whichever line
 * (one per truck) carries both stops in order. Null when no line does.
 */
export function positionOnRoute(
  lines: { line: LngLat[]; snaps: StopSnap[] }[],
  from: number,
  to: number,
  ratio: number,
): LngLat | null {
  let best: { line: LngLat[]; a: number; b: number; score: number } | null = null;
  for (const { line, snaps } of lines) {
    const a = snaps[from];
    const b = snaps[to];
    if (!a || !b || a.distance > MAX_SNAP_M || b.distance > MAX_SNAP_M || b.vertex < a.vertex) continue;
    const score = a.distance + b.distance;
    if (!best || score < best.score) best = { line, a: a.vertex, b: b.vertex, score };
  }
  return best ? pointAlong(best.line, best.a, best.b, ratio) : null;
}
