import type { CollectionType, UnifiedTrashCollectionPoint } from '../types';
import { taipeiIsoWeekday } from './taipeiTime';

/**
 * Weekly collection reminders as calendar events: an .ics file (Apple Calendar, Outlook,
 * Google import) and a Google Calendar "add event" link. Everything runs in the browser, so
 * the phone's calendar app does the reminding and no server keeps track of anyone's stops.
 */

/** A wall-clock time in Taiwan: `date` is YYYYMMDD, `time` is HHMMSS. */
export interface TaipeiDateTime {
  date: string;
  time: string;
}

export interface CalendarEvent {
  /** Stable per stop, so importing the file again updates the event instead of duplicating it. */
  uid: string;
  title: string;
  description: string;
  location: string;
  lat: number;
  lng: number;
  url: string;
  /** First occurrence, on a weekday the stop is served. */
  start: TaipeiDateTime;
  end: TaipeiDateTime;
  /** RRULE weekdays, e.g. ['MO', 'TU', 'TH']. */
  byDay: string[];
}

const RRULE_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
/** Shown as the event length when the source has no usable departure time. */
const DEFAULT_DURATION_MINUTES = 10;
/** The .ics alarm; Google's template link can't carry one, so Google uses the user's default. */
export const ICS_ALARM_MINUTES = 10;

/** Every ISO weekday the stop is served on, any collection type, ascending. */
export function serviceDays(schedule: UnifiedTrashCollectionPoint['schedule']): number[] {
  return [...new Set(Object.values(schedule ?? {}).flat())].filter(day => day >= 1 && day <= 7).sort((a, b) => a - b);
}

/** Whether the stop can be exported: it needs a weekly schedule and a readable arrival time. */
export function canAddToCalendar(point: Pick<UnifiedTrashCollectionPoint, 'schedule' | 'arrivalTime'>): boolean {
  return serviceDays(point.schedule).length > 0 && parseHhmm(point.arrivalTime) !== null;
}

/** "0730" → 450 minutes after midnight; null for anything else. */
export function parseHhmm(value: string): number | null {
  if (!/^\d{4}$/.test(value)) return null;
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(2));
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

const TAIPEI_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Taiwan as YYYYMMDD. */
export function taipeiDate(now: Date = new Date()): string {
  return TAIPEI_DATE.format(now).replaceAll('-', '');
}

/** YYYYMMDD plus whole days, by calendar arithmetic (no timezone involved). */
export function addDays(date: string, days: number): string {
  const utc = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(4, 6)) - 1, Number(date.slice(6)) + days));
  return utc.toISOString().slice(0, 10).replaceAll('-', '');
}

/** A date plus minutes after its midnight (may exceed a day) as a wall-clock time. */
function atMinutes(date: string, minutes: number): TaipeiDateTime {
  const dayOffset = Math.floor(minutes / 1440);
  const inDay = minutes % 1440;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: addDays(date, dayOffset), time: `${pad(Math.floor(inDay / 60))}${pad(inDay % 60)}00` };
}

/**
 * The first date, from today on, that falls on one of `days`. RFC 5545 counts DTSTART as an
 * occurrence even when it doesn't match BYDAY, so the event must start on a service day.
 */
export function firstServiceDate(days: number[], today: string, todayWeekday: number): string {
  for (let offset = 0; offset < 7; offset++) {
    const weekday = ((todayWeekday - 1 + offset) % 7) + 1;
    if (days.includes(weekday)) return addDays(today, offset);
  }
  return today;
}

export interface CalendarText {
  title: string;
  description: string;
}

/** The weekly event for a stop, or null when it has no schedule or arrival time. */
export function buildCalendarEvent(
  point: UnifiedTrashCollectionPoint,
  text: CalendarText,
  url: string,
  now: Date = new Date(),
): CalendarEvent | null {
  const days = serviceDays(point.schedule);
  const arrival = parseHhmm(point.arrivalTime);
  if (days.length === 0 || arrival === null) return null;

  const departure = parseHhmm(point.departureTime);
  // Departure before arrival means the visit runs past midnight
  const end =
    departure === null || departure === arrival
      ? arrival + DEFAULT_DURATION_MINUTES
      : departure > arrival
        ? departure
        : departure + 1440;

  const date = firstServiceDate(days, taipeiDate(now), taipeiIsoWeekday(now));
  return {
    uid: `${point.id}@garbage.yukai.dev`,
    title: text.title,
    description: text.description,
    // Chinese address: it's what map apps and calendar geocoders understand
    location: `${point.city}${point.district}${point.location}`,
    lat: Number(point.latitude),
    lng: Number(point.longitude),
    url,
    start: atMinutes(date, arrival),
    end: atMinutes(date, end),
    byDay: days.map(day => RRULE_DAYS[day - 1]!),
  };
}

/** Per-type weekdays, in the order types are listed, e.g. [['garbage', [1, 2]], ['recycling', [5]]]. */
export function scheduleByType(schedule: UnifiedTrashCollectionPoint['schedule']): [CollectionType, number[]][] {
  return (Object.entries(schedule ?? {}) as [CollectionType, number[]][]).filter(([, days]) => days.length > 0);
}

/** RFC 5545 TEXT escaping. */
function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

const encoder = new TextEncoder();

/** Fold a content line at 75 octets without splitting a UTF-8 character (each CJK character is 3). */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // Continuation lines start with a space, which counts toward their 75
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function utcStamp(now: Date): string {
  return `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
}

/** An iCalendar file with one weekly event and a reminder before each visit. */
export function toIcs(event: CalendarEvent, now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//garbage.yukai.dev//Garbage Truck Map//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    // Taiwan has had no daylight saving since 1979, so one fixed offset describes it
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Taipei',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:CST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    // Local time + TZID, not UTC: BYDAY is evaluated in DTSTART's zone, and a 07:00 Taipei
    // pickup is 23:00 UTC the day before
    `DTSTART;TZID=Asia/Taipei:${event.start.date}T${event.start.time}`,
    `DTEND;TZID=Asia/Taipei:${event.end.date}T${event.end.time}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${event.byDay.join(',')}`,
    `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    `LOCATION:${escapeText(event.location)}`,
    ...(Number.isFinite(event.lat) && Number.isFinite(event.lng) ? [`GEO:${event.lat};${event.lng}`] : []),
    `URL:${event.url}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(event.title)}`,
    `TRIGGER:-PT${ICS_ALARM_MINUTES}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** Google Calendar's prefilled "add event" page for the same weekly event. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${event.start.date}T${event.start.time}/${event.end.date}T${event.end.time}`,
    ctz: 'Asia/Taipei',
    recur: `RRULE:FREQ=WEEKLY;BYDAY=${event.byDay.join(',')}`,
    details: `${event.description}\n\n${event.url}`,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Save the .ics through a temporary link; the OS hands it to the calendar app. */
export function downloadIcs(event: CalendarEvent, filename: string, now: Date = new Date()): void {
  const blob = new Blob([toIcs(event, now)], { type: 'text/calendar;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start reading the blob before releasing it
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
