import { describe, expect, test } from 'bun:test';
import type { UnifiedTrashCollectionPoint } from '../types';
import {
  addDays,
  buildCalendarEvent,
  canAddToCalendar,
  firstServiceDate,
  foldLine,
  googleCalendarUrl,
  taipeiDate,
  toIcs,
} from './calendar';

const point: UnifiedTrashCollectionPoint = {
  id: 'new-taipei-abc123',
  city: '新北市',
  district: '板橋區',
  village: '留侯里',
  location: '府中路29號, 對面',
  route: '板橋1線',
  arrivalTime: '1930',
  departureTime: '1935',
  longitude: '121.4590',
  latitude: '25.0089',
  source: 'new-taipei',
  schedule: { garbage: [1, 2, 4, 5, 6], recycling: [1, 5] },
};
const text = { title: '垃圾車 · 留侯里', description: '一般垃圾：週一\n資源回收; 週五' };
// Sunday 2026-12-06 23:00 in Taipei is still Sunday 15:00 UTC
const sundayNight = new Date('2026-12-06T15:00:00Z');

describe('dates', () => {
  test('taipeiDate uses Taiwan time, not the device clock', () => {
    // 2026-12-06 20:00 UTC is already the 7th in Taipei
    expect(taipeiDate(new Date('2026-12-06T20:00:00Z'))).toBe('20261207');
  });

  test('addDays crosses months and years', () => {
    expect(addDays('20261230', 3)).toBe('20270102');
    expect(addDays('20280228', 1)).toBe('20280229');
  });

  test('firstServiceDate starts on a served weekday', () => {
    // Sunday the 6th → Monday the 7th
    expect(firstServiceDate([1, 5], '20261206', 7)).toBe('20261207');
    // Monday itself counts
    expect(firstServiceDate([1, 5], '20261207', 1)).toBe('20261207');
    expect(firstServiceDate([5], '20261207', 1)).toBe('20261211');
  });
});

describe('buildCalendarEvent', () => {
  test('a weekly event on every served weekday, starting on the next one', () => {
    const event = buildCalendarEvent(point, text, 'https://garbage.yukai.dev/?point=x', sundayNight)!;
    expect(event.byDay).toEqual(['MO', 'TU', 'TH', 'FR', 'SA']);
    expect(event.start).toEqual({ date: '20261207', time: '193000' });
    expect(event.end).toEqual({ date: '20261207', time: '193500' });
    expect(event.uid).toBe('new-taipei-abc123@garbage.yukai.dev');
    expect(event.location).toBe('新北市板橋區府中路29號, 對面');
  });

  test('a departure past midnight ends the next day', () => {
    const event = buildCalendarEvent({ ...point, arrivalTime: '2355', departureTime: '0005' }, text, 'u', sundayNight)!;
    expect(event.end).toEqual({ date: '20261208', time: '000500' });
  });

  test('a missing departure gets a short default slot', () => {
    const event = buildCalendarEvent({ ...point, departureTime: '' }, text, 'u', sundayNight)!;
    expect(event.end.time).toBe('194000');
  });

  test('stops without a schedule or time cannot be exported', () => {
    expect(buildCalendarEvent({ ...point, schedule: undefined }, text, 'u')).toBeNull();
    expect(buildCalendarEvent({ ...point, arrivalTime: '25:00' }, text, 'u')).toBeNull();
    expect(canAddToCalendar({ schedule: {}, arrivalTime: '0700' })).toBe(false);
    expect(canAddToCalendar(point)).toBe(true);
  });
});

describe('toIcs', () => {
  const event = buildCalendarEvent(point, text, 'https://garbage.yukai.dev/?point=x', sundayNight)!;
  const ics = toIcs(event, sundayNight);

  test('local Taipei times with a weekly rule and an alarm', () => {
    expect(ics).toContain('DTSTART;TZID=Asia/Taipei:20261207T193000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,TH,FR,SA\r\n');
    expect(ics).toContain('TRIGGER:-PT10M\r\n');
    expect(ics).toContain('DTSTAMP:20261206T150000Z\r\n');
    expect(ics).toContain('GEO:25.0089;121.459\r\n');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  test('escapes commas, semicolons and newlines', () => {
    expect(ics).toContain('LOCATION:新北市板橋區府中路29號\\, 對面');
    expect(ics).toContain('DESCRIPTION:一般垃圾：週一\\n資源回收\\; 週五');
  });

  test('no line is longer than 75 octets', () => {
    const encoder = new TextEncoder();
    for (const line of ics.split('\r\n')) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('foldLine', () => {
  test('never splits a multi-byte character and unfolds back to the original', () => {
    const line = `SUMMARY:${'垃圾車'.repeat(20)}`;
    const folded = foldLine(line);
    expect(folded).toContain('\r\n ');
    expect(folded.replaceAll('\r\n ', '')).toBe(line);
    expect(folded).not.toContain('�');
  });

  test('short lines are left alone', () => {
    expect(foldLine('VERSION:2.0')).toBe('VERSION:2.0');
  });
});

test('googleCalendarUrl carries the time zone and the weekly rule', () => {
  const event = buildCalendarEvent(point, text, 'https://garbage.yukai.dev/?point=x', sundayNight)!;
  const url = new URL(googleCalendarUrl(event));
  expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
  expect(url.searchParams.get('action')).toBe('TEMPLATE');
  expect(url.searchParams.get('dates')).toBe('20261207T193000/20261207T193500');
  expect(url.searchParams.get('ctz')).toBe('Asia/Taipei');
  expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,TH,FR,SA');
  expect(url.searchParams.get('details')).toContain('https://garbage.yukai.dev/?point=x');
});
