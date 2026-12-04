import { expect, test } from 'bun:test';
import { truckStop } from './api';
import type { UnifiedTrashCollectionPoint } from './types';

const stop = (arrivalTime: string, departureTime: string) => ({ arrivalTime, departureTime }) as UnifiedTrashCollectionPoint;
const route = [stop('1630', '1640'), stop('1641', '1651'), stop('2030', '2045')];
const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2));

test('truckStop before the first arrival heads to the first stop', () => {
  expect(truckStop(route, at('1600'))).toEqual({ index: 0, atStop: false, status: 'before' });
});

test('truckStop at a stop, inclusive of arrival and departure minutes', () => {
  expect(truckStop(route, at('1630'))).toEqual({ index: 0, atStop: true, status: 'active' });
  expect(truckStop(route, at('1640'))).toEqual({ index: 0, atStop: true, status: 'active' });
});

test('truckStop between stops heads to the next one, even across a long break', () => {
  expect(truckStop(route, at('1700'))).toEqual({ index: 2, atStop: false, status: 'active' });
});

test('truckStop after the last departure is done', () => {
  expect(truckStop(route, at('2100'))).toEqual({ index: 2, atStop: false, status: 'after' });
  expect(truckStop([], at('2100'))).toBeNull();
});
