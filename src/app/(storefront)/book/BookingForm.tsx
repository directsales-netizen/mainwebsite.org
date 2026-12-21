'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Phone, Video } from 'lucide-react';
import { buttonVariants, cardVariants, cn, inputVariants } from '@/design';
import { TOPIC_LABELS, type BookingFormat, type BookingTopic, type TimeSlot } from '@/lib/booking/types';

const FORMATS: { id: BookingFormat; title: string; detail: string; Icon: typeof Video }[] = [
  {
    id: 'video',
    title: 'Video Call',
    detail: 'Google Meet, 30 minutes. Name and email required. A Meet link is provided after the Owner confirms.',
    Icon: Video,
  },
  {
    id: 'phone',
    title: 'Phone Call',
    detail: '15 or 30 minutes. Name, email, and phone number required.',
    Icon: Phone,
  },
  {
    id: 'email',
    title: 'Email Consultation',
    detail: 'Send a written inquiry. Name, email, topic, and question details required.',
    Icon: Mail,
  },
];

const TOPICS = Object.entries(TOPIC_LABELS) as [BookingTopic, string][];

function etDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function defaultBookingDate(): string {
  const now = new Date();
  for (let offset = 0; offset < 14; offset += 1) {
    const candidate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(candidate);
    if (weekday !== 'Sat' && weekday !== 'Sun') return etDateKey(candidate);
  }
  return etDateKey(now);
}

export default function BookingForm() {
  const router = useRouter();
  const [format, setFormat] = useState<BookingFormat>('video');
  const [topic, setTopic] = useState<BookingTopic>('appointment_consultation');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [details, setDetails] = useState('');
  const [preferredResponseWindow, setPreferredResponseWindow] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<15 | 30>(30);
  const [date, setDate] = useState(defaultBookingDate);
  const [time, setTime] = useState('');
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const needsSlot = format === 'video' || format === 'phone';
  const duration = format === 'phone' ? durationMinutes : 30;

  useEffect(() => {
    if (!needsSlot || !date) return;
    let cancelled = false;
    fetch(`/api/booking/availability?date=${encodeURIComponent(date)}&duration=${duration}`)
      .then(async (response) => {
        const data = (await response.json()) as { slots?: TimeSlot[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load times.');
        if (!cancelled) {
          setSlots(data.slots ?? []);
          setTime('');
          setSlotsError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSlots([]);
          setTime('');
          setSlotsError(err instanceof Error ? err.message : 'Unable to load times.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [needsSlot, date, duration]);

  const availableSlots = useMemo(() => slots.filter((slot) => slot.available), [slots]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const selected = slots.find((slot) => slot.startUtc === time);
    const response = await fetch('/api/booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        email,
        phone,
        format,
        topic,
        durationMinutes: duration,
        date,
        time: selected
          ? new Intl.DateTimeFormat('en-GB', {
              timeZone: 'America/New_York',
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
            }).format(new Date(selected.startUtc))
          : undefined,
        notes,
        details,
        preferredResponseWindow,
      }),
    });
    const data = (await response.json().catch(() => null)) as { referenceId?: string; error?: string } | null;
    if (!response.ok || !data?.referenceId) {
      setError(data?.error ?? 'Something went wrong. Please try again.');
      setIsSubmitting(false);
      return;
    }
    router.push(`/book/confirmation/${data.referenceId}`);
  }

  return (
    <form onSubmit={handleSubmit} className={cn(cardVariants.base, 'flex flex-col gap-6')} noValidate>
      <fieldset>
        <legend className="text-h5 font-heading font-semibold text-neutral-white">Booking format</legend>
        <div className="mt-4 grid grid-cols-1 gap-3 tablet:grid-cols-3">
          {FORMATS.map(({ id, title, detail, Icon }) => {
            const selected = format === id;
            return (
              <label
                key={id}
                className={cn(
                  'cursor-pointer rounded-lg border p-4 transition-colors duration-300',
                  selected
                    ? 'border-accent-primary bg-accent-primary/10'
                    : 'border-neutral-titanium/20 bg-bg-primary hover:border-accent-primary/40'
                )}
              >
                <input
                  type="radio"
                  name="format"
                  value={id}
                  checked={selected}
                  onChange={() => setFormat(id)}
                  className="sr-only"
                />
                <Icon size={20} className="text-accent-primary" aria-hidden="true" />
                <span className="mt-3 block text-body-md font-body font-semibold text-neutral-white">{title}</span>
                <span className="mt-1 block text-body-sm font-body text-neutral-silver">{detail}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="booking-topic" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Inquiry topic
        </label>
        <select
          id="booking-topic"
          className={inputVariants.base}
          value={topic}
          onChange={(event) => setTopic(event.target.value as BookingTopic)}
        >
          {TOPICS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
        <div>
          <label htmlFor="booking-name" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Full name
          </label>
          <input
            id="booking-name"
            className={inputVariants.base}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
        </div>
        <div>
          <label htmlFor="booking-email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Email
          </label>
          <input
            id="booking-email"
            type="email"
            className={inputVariants.base}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </div>
      </div>

      {(format === 'phone' || format === 'video') && (
        <div>
          <label htmlFor="booking-phone" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Phone {format === 'phone' ? '' : '(optional)'}
          </label>
          <input
            id="booking-phone"
            type="tel"
            className={inputVariants.base}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            required={format === 'phone'}
          />
        </div>
      )}

      {format === 'phone' && (
        <fieldset>
          <legend className="mb-1.5 text-label-md font-body text-neutral-light-gray">Call length</legend>
          <div className="flex flex-wrap gap-3">
            {[15, 30].map((value) => (
              <label key={value} className="inline-flex items-center gap-2 text-body-sm font-body text-neutral-white">
                <input
                  type="radio"
                  name="duration"
                  value={value}
                  checked={durationMinutes === value}
                  onChange={() => setDurationMinutes(value as 15 | 30)}
                />
                {value} minutes
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {needsSlot && (
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <div>
            <label htmlFor="booking-date" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Date (Eastern Time)
            </label>
            <input
              id="booking-date"
              type="date"
              className={inputVariants.base}
              value={date}
              min={etDateKey(new Date())}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="booking-time" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Time slot (Eastern Time)
            </label>
            <select
              id="booking-time"
              className={inputVariants.base}
              value={time}
              onChange={(event) => setTime(event.target.value)}
              required
            >
              <option value="">Select a time</option>
              {availableSlots.map((slot) => (
                <option key={slot.startUtc} value={slot.startUtc}>
                  {slot.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-caption font-body text-neutral-silver">
              Default hours are Monday–Friday, 9:00 AM–5:00 PM Eastern Time, in 30-minute slots.
            </p>
            {slotsError && <p className="mt-2 text-body-sm font-body text-error">{slotsError}</p>}
            {!slotsError && availableSlots.length === 0 && (
              <p className="mt-2 text-body-sm font-body text-neutral-silver">No open slots on this date.</p>
            )}
          </div>
        </div>
      )}

      {format === 'email' && (
        <>
          <div>
            <label htmlFor="booking-details" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Question / details
            </label>
            <textarea
              id="booking-details"
              className={cn(inputVariants.base, 'min-h-32')}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="booking-window" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Preferred response window (optional, Eastern Time)
            </label>
            <input
              id="booking-window"
              className={inputVariants.base}
              value={preferredResponseWindow}
              onChange={(event) => setPreferredResponseWindow(event.target.value)}
              placeholder="Example: Weekday mornings, Eastern Time"
            />
          </div>
        </>
      )}

      {format !== 'email' && (
        <div>
          <label htmlFor="booking-notes" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Notes (optional)
          </label>
          <textarea
            id="booking-notes"
            className={cn(inputVariants.base, 'min-h-24')}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}

      <button type="submit" disabled={isSubmitting} className={cn(buttonVariants.primary, 'px-6 py-3 text-body-sm')}>
        {isSubmitting ? 'Submitting…' : 'Submit request'}
      </button>
      <p className="text-caption font-body text-neutral-silver">
        Submitting creates a Pending Confirmation request for Owner review. We use your name, email, and any phone
        number or notes only to review and respond to this request. See the{' '}
        <a href="/privacy" className="text-accent-primary hover:underline">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
