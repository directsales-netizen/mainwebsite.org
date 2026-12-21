export const BOOKING_TIMEZONE = 'America/New_York';
export const BOOKING_TIMEZONE_LABEL = 'Eastern Time';

export const BOOKING_FORMATS = ['video', 'phone', 'email'] as const;
export type BookingFormat = (typeof BOOKING_FORMATS)[number];

export const BOOKING_STATUSES = ['pending', 'confirmed', 'declined', 'completed'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TOPICS = [
  'appointment_consultation',
  'refurbished_electronics',
  'availability_pricing',
  'government_procurement',
  'general_business',
] as const;
export type BookingTopic = (typeof BOOKING_TOPICS)[number];

export const PHONE_DURATIONS = [15, 30] as const;
export type PhoneDuration = (typeof PHONE_DURATIONS)[number];

export interface BookingRecord {
  id: string;
  referenceId: string;
  name: string;
  email: string;
  phone: string | null;
  format: BookingFormat;
  topic: BookingTopic;
  durationMinutes: number | null;
  scheduledStartUtc: string | null;
  scheduledStartEt: string | null;
  scheduledEndUtc: string | null;
  preferredResponseWindow: string | null;
  details: string | null;
  notes: string | null;
  status: BookingStatus;
  meetLink: string | null;
  ownerNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyHours {
  /** 0 = Sunday … 6 = Saturday, matching America/New_York local weekday. */
  weekday: number;
  enabled: boolean;
  start: string;
  end: string;
}

export interface AvailabilityConfig {
  timezone: typeof BOOKING_TIMEZONE;
  slotMinutes: number;
  weeklyHours: WeeklyHours[];
  blockedDates: string[];
}

export interface TimeSlot {
  startUtc: string;
  endUtc: string;
  startEt: string;
  label: string;
  available: boolean;
}

export interface CreateBookingInput {
  name: string;
  email: string;
  phone?: string;
  format: BookingFormat;
  topic: BookingTopic;
  durationMinutes?: number;
  date?: string;
  time?: string;
  preferredResponseWindow?: string;
  details?: string;
  notes?: string;
}

export interface BookingListFilters {
  status?: BookingStatus | 'all';
  format?: BookingFormat | 'all';
  query?: string;
}

export const TOPIC_LABELS: Record<BookingTopic, string> = {
  appointment_consultation: 'Appointment Consultation',
  refurbished_electronics: 'Refurbished Electronics & Hardware Inquiry',
  availability_pricing: 'Product Availability & Pricing Question',
  government_procurement: 'Government Contracting / Procurement Inquiry',
  general_business: 'General Business Consultation',
};

export const FORMAT_LABELS: Record<BookingFormat, string> = {
  video: 'Video Call (Google Meet, 30 min)',
  phone: 'Phone Call',
  email: 'Email Consultation',
};

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Pending Confirmation',
  confirmed: 'Confirmed',
  declined: 'Declined',
  completed: 'Completed',
};
