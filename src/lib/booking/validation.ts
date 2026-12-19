import {
  BOOKING_FORMATS,
  BOOKING_TOPICS,
  PHONE_DURATIONS,
  type BookingFormat,
  type BookingTopic,
  type CreateBookingInput,
} from './types';
import { parseEtDate, parseHm } from './timezone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+]?[\d\s().-]{7,20}$/;
const NAME_RE = /^[\p{L}\p{M} .'-]{2,80}$/u;

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  value?: CreateBookingInput;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateCreateBooking(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Invalid request.'] };
  }
  const body = raw as Record<string, unknown>;

  const name = asString(body.name);
  const email = asString(body.email).toLowerCase();
  const phone = asString(body.phone);
  const format = asString(body.format) as BookingFormat;
  const topic = asString(body.topic) as BookingTopic;
  const details = asString(body.details);
  const notes = asString(body.notes);
  const preferredResponseWindow = asString(body.preferredResponseWindow);
  const date = asString(body.date);
  const time = asString(body.time);
  const durationRaw = body.durationMinutes;

  if (!NAME_RE.test(name)) errors.push('Enter your full name.');
  if (!EMAIL_RE.test(email) || email.length > 120) errors.push('Enter a valid email address.');
  if (!BOOKING_FORMATS.includes(format)) errors.push('Choose a booking format.');
  if (!BOOKING_TOPICS.includes(topic)) errors.push('Choose a verified inquiry topic.');

  if (format === 'phone') {
    if (!PHONE_RE.test(phone)) errors.push('A phone number is required for phone calls.');
  } else if (phone && !PHONE_RE.test(phone)) {
    errors.push('Enter a valid phone number.');
  }

  let durationMinutes: number | undefined;
  if (format === 'video') {
    durationMinutes = 30;
  } else if (format === 'phone') {
    const duration = typeof durationRaw === 'number' ? durationRaw : Number(durationRaw);
    if (!PHONE_DURATIONS.includes(duration as 15 | 30)) {
      errors.push('Choose a 15-minute or 30-minute phone call.');
    } else {
      durationMinutes = duration;
    }
  }

  if (format === 'video' || format === 'phone') {
    if (!parseEtDate(date)) errors.push('Choose a date.');
    if (!parseHm(time)) errors.push('Choose a time slot.');
  }

  if (format === 'email') {
    if (details.length < 10) errors.push('Describe your question in at least 10 characters.');
    if (details.length > 4000) errors.push('Question details must be 4,000 characters or fewer.');
  } else if (details.length > 4000) {
    errors.push('Details must be 4,000 characters or fewer.');
  }

  if (notes.length > 1000) errors.push('Notes must be 1,000 characters or fewer.');
  if (preferredResponseWindow.length > 200) {
    errors.push('Preferred response window must be 200 characters or fewer.');
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    value: {
      name,
      email,
      phone: phone || undefined,
      format,
      topic,
      durationMinutes,
      date: date || undefined,
      time: time || undefined,
      preferredResponseWindow: preferredResponseWindow || undefined,
      details: details || undefined,
      notes: notes || undefined,
    },
  };
}

export function isSafeMeetLink(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'meet.google.com' || url.hostname.endsWith('.meet.google.com'));
  } catch {
    return false;
  }
}
