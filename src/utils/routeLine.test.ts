import { expect, test } from 'bun:test';
import { metres, pointAlong, positionOnRoute, snapStopsToLine } from './routeLine';

// An L-shaped road in Taipei: east along a street, then north (~0.001° ≈ 100 m)
const L: [number, number][] = [
  [121.5, 25.0],
  [121.501, 25.0],
  [121.502, 25.0],
  [121.502, 25.001],
  [121.502, 25.002],
];

test('pointAlong follows the bend instead of cutting the corner', () => {
  const [lng, lat] = pointAlong(L, 0, 4, 0.5);
  // Halfway by distance is just past the corner (east-west degrees are shorter at this latitude),
  // on the northbound street, far from the straight diagonal's midpoint (121.501, 25.001)
  expect(lng).toBeCloseTo(121.502, 6);
  expect(lat).toBeGreaterThan(25.0);
  expect(lat).toBeLessThan(25.0002);
});

test('pointAlong clamps the ratio and handles a zero-length span', () => {
  expect(pointAlong(L, 0, 4, 2)).toEqual(L[4]);
  expect(pointAlong(L, 2, 2, 0.5)).toEqual(L[2]);
});

test('snapStopsToLine matches a revisited street to the later pass for the later stop', () => {
  // Out along the street and back the same way
  const outAndBack: [number, number][] = [...L, ...[...L].reverse()];
  const stop: [number, number] = [121.501, 25.00001];
  const snaps = snapStopsToLine(outAndBack, [stop, [121.502, 25.002], stop]);
  expect(snaps.map(s => s.vertex)).toEqual([1, 4, 8]);
});

test('positionOnRoute skips lines the stops are far from, falling back to null', () => {
  const lines = [{ line: L, snaps: snapStopsToLine(L, [L[0], L[4]]) }];
  expect(positionOnRoute(lines, 0, 1, 0.5)).not.toBeNull();
  const far: [number, number] = [121.6, 25.1];
  const offLine = [{ line: L, snaps: snapStopsToLine(L, [L[0], far]) }];
  expect(positionOnRoute(offLine, 0, 1, 0.5)).toBeNull();
});

test('metres is about 100 m for 0.001° of latitude', () => {
  expect(metres([121.5, 25.0], [121.5, 25.001])).toBeCloseTo(111, 0);
});
