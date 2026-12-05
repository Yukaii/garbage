import { describe, expect, test } from 'bun:test';
import type { UnifiedTrashCollectionPoint } from '../types';
import type { LiveTruck } from './feeds';
import { findRouteTruck, liveTruckStop, minutesSince, routeKeysByVehicle, shortPlace } from './join';

// Stops ~111 m apart heading north along one street
const stop = (index: number, vehicleKey = '234007'): UnifiedTrashCollectionPoint => ({
  id: `s${index}`,
  city: '新北市',
  district: '永和區',
  village: '',
  location: `stop ${index}`,
  route: 'A路線',
  arrivalTime: '1900',
  departureTime: '1910',
  longitude: '121.5',
  latitude: String(25 + index * 0.001),
  source: 'new-taipei',
  vehicleKey,
});
const stops = [0, 1, 2, 3, 4].map(index => stop(index));
const truckAt = (lat: number, key = '234007'): LiveTruck => ({ car: 'KEV-8227', key, lng: 121.5, lat, time: '2026-12-05T20:58:01+08:00' });

describe('liveTruckStop', () => {
  test('at a stop', () => {
    expect(liveTruckStop(stops, truckAt(25.002))).toEqual({ index: 2, atStop: true, status: 'active' });
  });

  test('between stops it is heading to the next one', () => {
    // 45% of the way from stop 1 to stop 2: nearer stop 1, but past it
    expect(liveTruckStop(stops, truckAt(25.00145))).toEqual({ index: 2, atStop: false, status: 'active' });
    // 60% of the way: nearer stop 2, still heading to it
    expect(liveTruckStop(stops, truckAt(25.0016))).toEqual({ index: 2, atStop: false, status: 'active' });
  });

  test('away from the route', () => {
    expect(liveTruckStop(stops, truckAt(25.05))).toBeNull();
  });

  test('a street driven twice resolves to the pass the timetable expects', () => {
    const loop = [...stops, stop(3), stop(2)].map((s, i) => ({ ...s, id: `l${i}` }));
    const truck = truckAt(25.002);
    expect(liveTruckStop(loop, truck, 1)?.index).toBe(2);
    expect(liveTruckStop(loop, truck, 6)?.index).toBe(6);
  });
});

describe('findRouteTruck', () => {
  test('matches by vehicle key', () => {
    expect(findRouteTruck(stops, [truckAt(25, 'other'), truckAt(25.001)])?.key).toBe('234007');
    expect(findRouteTruck(stops, [truckAt(25, 'other')])).toBeNull();
  });

  test('a route name shared by two lineids picks the truck nearest the estimate', () => {
    const mixed = [stop(0, '231001'), stop(1, '239001')];
    const near = findRouteTruck(mixed, [truckAt(25.3, '231001'), truckAt(25.001, '239001')], [121.5, 25.0012]);
    expect(near?.key).toBe('239001');
  });
});

test('routeKeysByVehicle', () => {
  const map = routeKeysByVehicle(new Map([['new-taipei-A路線', stops]]));
  expect(map.get('new-taipei|234007')).toBe('new-taipei-A路線');
});

test('minutesSince', () => {
  const now = Date.parse('2026-12-05T21:00:30+08:00');
  expect(minutesSince('2026-12-05T20:58:01+08:00', now)).toBe(2);
  expect(minutesSince('2026-12-05T21:01:00+08:00', now)).toBe(0);
});

test('shortPlace drops the city and district', () => {
  expect(shortPlace('新北市新店區溪園路395號')).toBe('溪園路395號');
  expect(shortPlace('台中市龍井區 蚵寮路255巷')).toBe('蚵寮路255巷');
  expect(shortPlace('清淨園區')).toBe('清淨園區');
  expect(shortPlace('山腳里 中山一路與龍山街1號(巷口)')).toBe('山腳里 中山一路與龍山街1號(巷口)');
});
