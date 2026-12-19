import type { AvailabilityConfig } from './types';
import { BOOKING_TIMEZONE } from './types';

export const DEFAULT_AVAILABILITY: AvailabilityConfig = {
  timezone: BOOKING_TIMEZONE,
  slotMinutes: 30,
  weeklyHours: [
    { weekday: 0, enabled: false, start: '09:00', end: '17:00' },
    { weekday: 1, enabled: true, start: '09:00', end: '17:00' },
    { weekday: 2, enabled: true, start: '09:00', end: '17:00' },
    { weekday: 3, enabled: true, start: '09:00', end: '17:00' },
    { weekday: 4, enabled: true, start: '09:00', end: '17:00' },
    { weekday: 5, enabled: true, start: '09:00', end: '17:00' },
    { weekday: 6, enabled: false, start: '09:00', end: '17:00' },
  ],
  blockedDates: [],
};

export const WEEKDAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
