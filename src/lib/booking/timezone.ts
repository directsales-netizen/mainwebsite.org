import { BOOKING_TIMEZONE, BOOKING_TIMEZONE_LABEL } from './types';

interface EtParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function readParts(date: Date): EtParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: BOOKING_TIMEZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const bag: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') bag[part.type] = part.value;
  }
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: WEEKDAY_INDEX[bag.weekday] ?? 0,
  };
}

export function getEtParts(date: Date): EtParts {
  return readParts(date);
}

export function etDateKey(date: Date): string {
  const parts = readParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

export function parseEtDate(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function parseHm(value: string): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/** Convert an America/New_York wall-clock date+time into a UTC Date. */
export function etWallTimeToUtc(dateKey: string, hm: string): Date | null {
  const date = parseEtDate(dateKey);
  const time = parseHm(hm);
  if (!date || !time) return null;

  let utc = Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, 0);
  for (let i = 0; i < 4; i += 1) {
    const parts = readParts(new Date(utc));
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const desired = Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, 0);
    const delta = desired - asUtc;
    if (delta === 0) break;
    utc += delta;
  }
  return new Date(utc);
}

export function formatEtDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: BOOKING_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

export function formatEtDate(dateKey: string): string {
  const utc = etWallTimeToUtc(dateKey, '12:00');
  if (!utc) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: BOOKING_TIMEZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(utc);
}

export function formatEtTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: BOOKING_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

export function formatEtStamp(iso: string): string {
  const parts = readParts(new Date(iso));
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')} ${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')} ${BOOKING_TIMEZONE_LABEL}`;
}

export function addMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

export function weekdayForEtDate(dateKey: string): number | null {
  const utc = etWallTimeToUtc(dateKey, '12:00');
  if (!utc) return null;
  return readParts(utc).weekday;
}

export function compareHm(a: string, b: string): number {
  return a.localeCompare(b);
}

export function addMinutesToHm(hm: string, minutes: number): string | null {
  const parsed = parseHm(hm);
  if (!parsed) return null;
  const total = parsed.hour * 60 + parsed.minute + minutes;
  if (total < 0 || total >= 24 * 60) return null;
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
