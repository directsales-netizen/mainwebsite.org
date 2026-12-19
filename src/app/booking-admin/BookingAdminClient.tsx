'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { buttonVariants, cardVariants, cn, inputVariants, spacing } from '@/design';
import { WEEKDAY_LABELS } from '@/lib/booking/defaults';
import {
  FORMAT_LABELS,
  STATUS_LABELS,
  TOPIC_LABELS,
  type AvailabilityConfig,
  type BookingFormat,
  type BookingRecord,
  type BookingStatus,
} from '@/lib/booking/types';
import { formatEtDateTime } from '@/lib/booking/timezone';

interface AdminBooking extends BookingRecord {
  emailDraft: { subject: string; body: string; mailto: string };
}

export default function BookingAdminClient() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [status, setStatus] = useState<BookingStatus | 'all'>('all');
  const [format, setFormat] = useState<BookingFormat | 'all'>('all');
  const [query, setQuery] = useState('');
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [availability, setAvailability] = useState<AvailabilityConfig | null>(null);
  const [blockedDate, setBlockedDate] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [meetLinks, setMeetLinks] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadDashboard = useCallback(async () => {
    const params = new URLSearchParams({ status, format, q: query });
    const [bookingsRes, availabilityRes] = await Promise.all([
      fetch(`/api/booking-admin/bookings?${params.toString()}`),
      fetch('/api/booking-admin/availability'),
    ]);
    if (bookingsRes.status === 401) {
      setAuthenticated(false);
      return;
    }
    const bookingsData = (await bookingsRes.json()) as { bookings: AdminBooking[] };
    const availabilityData = (await availabilityRes.json()) as { availability: AvailabilityConfig };
    setBookings(bookingsData.bookings ?? []);
    setAvailability(availabilityData.availability ?? null);
  }, [status, format, query]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const response = await fetch('/api/booking-admin/session');
      const data = (await response.json()) as { configured: boolean; authenticated: boolean };
      if (!cancelled) {
        setConfigured(data.configured);
        setAuthenticated(data.authenticated);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    void (async () => {
      await loadDashboard();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [authenticated, loadDashboard]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError(null);
    const response = await fetch('/api/booking-admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setLoginError(data?.error ?? 'Unable to sign in.');
      return;
    }
    setAuthenticated(true);
    setPasscode('');
  }

  async function review(id: string, action: 'confirm' | 'decline' | 'complete') {
    setMessage(null);
    const response = await fetch(`/api/booking-admin/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        meetLink: meetLinks[id],
        ownerNote: notes[id],
      }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setMessage(data?.error ?? 'Unable to update booking.');
      return;
    }
    await loadDashboard();
  }

  async function saveAvailability() {
    if (!availability) return;
    setMessage(null);
    const response = await fetch('/api/booking-admin/availability', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(availability),
    });
    const data = (await response.json().catch(() => null)) as { error?: string; availability?: AvailabilityConfig } | null;
    if (!response.ok) {
      setMessage(data?.error ?? 'Unable to save availability.');
      return;
    }
    setAvailability(data?.availability ?? availability);
    setMessage('Availability saved. All hours are Eastern Time.');
  }

  const pendingCount = useMemo(() => bookings.filter((booking) => booking.status === 'pending').length, [bookings]);

  if (configured === null) {
    return (
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
        <p className="text-body-md font-body text-neutral-light-gray">Checking owner access…</p>
      </section>
    );
  }

  if (!configured) {
    return (
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
        <h1 className="text-h1 font-heading font-bold text-neutral-white">Booking review locked</h1>
        <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
          Owner review stays locked until the <code>OWNER_PASSCODE</code> environment secret is configured. Booking
          records are never listed publicly.
        </p>
      </section>
    );
  }

  if (!authenticated) {
    return (
      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-md')}>
        <h1 className="text-h1 font-heading font-bold text-neutral-white">Owner booking review</h1>
        <p className="mt-4 text-body-md font-body text-neutral-light-gray">
          Enter the owner passcode to review client booking requests.
        </p>
        <form onSubmit={handleLogin} className={cn(cardVariants.base, 'mt-8 flex flex-col gap-4')}>
          <label htmlFor="owner-passcode" className="text-label-md font-body text-neutral-light-gray">
            Owner passcode
          </label>
          <input
            id="owner-passcode"
            type="password"
            className={inputVariants.base}
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoComplete="current-password"
          />
          {loginError && (
            <p role="alert" className="text-body-sm font-body text-error">
              {loginError}
            </p>
          )}
          <button type="submit" className={cn(buttonVariants.primary, 'px-6 py-3 text-body-sm')}>
            Unlock review
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-end tablet:justify-between">
        <div>
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">
            Owner review
          </p>
          <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Client bookings</h1>
          <p className="mt-3 text-body-md font-body text-neutral-light-gray">
            {pendingCount} pending confirmation. Emails are drafts only — nothing is sent automatically. All times
            are Eastern Time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/booking-admin/export?format=json" className={cn(buttonVariants.ghost, 'px-4 py-2 text-body-sm')}>
            Export JSON
          </a>
          <a href="/api/booking-admin/export?format=csv" className={cn(buttonVariants.ghost, 'px-4 py-2 text-body-sm')}>
            Export CSV
          </a>
          <button
            type="button"
            className={cn(buttonVariants.secondary, 'px-4 py-2 text-body-sm')}
            onClick={async () => {
              await fetch('/api/booking-admin/logout', { method: 'POST' });
              setAuthenticated(false);
            }}
          >
            Log out
          </button>
        </div>
      </div>

      <div className={cn(cardVariants.base, 'mt-8 grid grid-cols-1 gap-4 tablet:grid-cols-3')}>
        <div>
          <label htmlFor="filter-status" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Status
          </label>
          <select
            id="filter-status"
            className={inputVariants.base}
            value={status}
            onChange={(event) => setStatus(event.target.value as BookingStatus | 'all')}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending Confirmation</option>
            <option value="confirmed">Confirmed</option>
            <option value="declined">Declined</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-format" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Format
          </label>
          <select
            id="filter-format"
            className={inputVariants.base}
            value={format}
            onChange={(event) => setFormat(event.target.value as BookingFormat | 'all')}
          >
            <option value="all">All formats</option>
            <option value="video">Video</option>
            <option value="phone">Phone</option>
            <option value="email">Email</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-query" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Search
          </label>
          <input
            id="filter-query"
            className={inputVariants.base}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email, reference…"
          />
        </div>
      </div>

      {message && <p className="mt-4 text-body-sm font-body text-accent-primary">{message}</p>}

      <div className="mt-8 flex flex-col gap-4">
        {bookings.length === 0 && (
          <div className={cardVariants.base}>
            <p className="text-body-md font-body text-neutral-light-gray">No booking requests match these filters.</p>
          </div>
        )}
        {bookings.map((booking) => (
          <article key={booking.id} className={cardVariants.base}>
            <div className="flex flex-col gap-2 tablet:flex-row tablet:items-start tablet:justify-between">
              <div>
                <h2 className="text-h5 font-heading font-semibold text-neutral-white">{booking.referenceId}</h2>
                <p className="text-body-sm font-body text-neutral-silver">
                  {STATUS_LABELS[booking.status]} · {FORMAT_LABELS[booking.format]}
                </p>
              </div>
              <p className="text-body-sm font-body text-neutral-light-gray">
                {booking.scheduledStartUtc ? formatEtDateTime(booking.scheduledStartUtc) : 'Email consultation'}
              </p>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-3 tablet:grid-cols-2">
              <div>
                <dt className="text-label-sm font-body text-neutral-silver">Client</dt>
                <dd className="text-body-sm font-body text-neutral-white">
                  {booking.name} · {booking.email}
                  {booking.phone ? ` · ${booking.phone}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-label-sm font-body text-neutral-silver">Topic</dt>
                <dd className="text-body-sm font-body text-neutral-white">{TOPIC_LABELS[booking.topic]}</dd>
              </div>
            </dl>
            {(booking.details || booking.notes) && (
              <p className="mt-3 text-body-sm font-body text-neutral-light-gray">{booking.details || booking.notes}</p>
            )}

            {booking.format === 'video' && booking.status === 'pending' && (
              <div className="mt-4">
                <label htmlFor={`meet-${booking.id}`} className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
                  Google Meet link (optional)
                </label>
                <input
                  id={`meet-${booking.id}`}
                  className={inputVariants.base}
                  value={meetLinks[booking.id] ?? booking.meetLink ?? ''}
                  onChange={(event) => setMeetLinks((current) => ({ ...current, [booking.id]: event.target.value }))}
                  placeholder="https://meet.google.com/..."
                />
              </div>
            )}
            <div className="mt-4">
              <label htmlFor={`note-${booking.id}`} className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
                Owner note (optional)
              </label>
              <input
                id={`note-${booking.id}`}
                className={inputVariants.base}
                value={notes[booking.id] ?? booking.ownerNote ?? ''}
                onChange={(event) => setNotes((current) => ({ ...current, [booking.id]: event.target.value }))}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {booking.status === 'pending' && (
                <button type="button" className={cn(buttonVariants.primary, 'px-4 py-2 text-body-sm')} onClick={() => review(booking.id, 'confirm')}>
                  Confirm
                </button>
              )}
              {(booking.status === 'pending' || booking.status === 'confirmed') && (
                <button type="button" className={cn(buttonVariants.danger, 'px-4 py-2 text-body-sm')} onClick={() => review(booking.id, 'decline')}>
                  Decline
                </button>
              )}
              {booking.status === 'confirmed' && (
                <button type="button" className={cn(buttonVariants.secondary, 'px-4 py-2 text-body-sm')} onClick={() => review(booking.id, 'complete')}>
                  Mark completed
                </button>
              )}
            </div>

            <div className="mt-4 rounded-md border border-neutral-titanium/20 bg-bg-primary p-4">
              <p className="text-label-md font-body font-semibold text-neutral-white">Email draft</p>
              <pre className="mt-2 whitespace-pre-wrap text-body-sm font-body text-neutral-light-gray">{booking.emailDraft.body}</pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={cn(buttonVariants.ghost, 'px-4 py-2 text-body-sm')}
                  onClick={() => navigator.clipboard.writeText(booking.emailDraft.body)}
                >
                  Copy draft
                </button>
                <a href={booking.emailDraft.mailto} className={cn(buttonVariants.ghost, 'px-4 py-2 text-body-sm')}>
                  Open mailto
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {availability && (
        <div className={cn(cardVariants.base, 'mt-10')}>
          <h2 className="text-h4 font-heading font-bold text-neutral-white">Availability manager</h2>
          <p className="mt-2 text-body-sm font-body text-neutral-light-gray">
            Toggle weekdays and set hours in Eastern Time. Blocked dates hide every slot that day.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {availability.weeklyHours.map((day, index) => (
              <div key={day.weekday} className="grid grid-cols-1 gap-3 tablet:grid-cols-[160px_1fr_1fr] tablet:items-center">
                <label className="inline-flex items-center gap-2 text-body-sm font-body text-neutral-white">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={day.enabled}
                    onChange={(event) => {
                      const weeklyHours = availability.weeklyHours.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, enabled: event.target.checked } : entry
                      );
                      setAvailability({ ...availability, weeklyHours });
                    }}
                  />
                  {WEEKDAY_LABELS[day.weekday]}
                </label>
                <input
                  type="time"
                  className={inputVariants.base}
                  value={day.start}
                  onChange={(event) => {
                    const weeklyHours = availability.weeklyHours.map((entry, entryIndex) =>
                      entryIndex === index ? { ...entry, start: event.target.value } : entry
                    );
                    setAvailability({ ...availability, weeklyHours });
                  }}
                />
                <input
                  type="time"
                  className={inputVariants.base}
                  value={day.end}
                  onChange={(event) => {
                    const weeklyHours = availability.weeklyHours.map((entry, entryIndex) =>
                      entryIndex === index ? { ...entry, end: event.target.value } : entry
                    );
                    setAvailability({ ...availability, weeklyHours });
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3 tablet:flex-row">
            <input
              type="date"
              className={inputVariants.base}
              value={blockedDate}
              onChange={(event) => setBlockedDate(event.target.value)}
            />
            <button
              type="button"
              className={cn(buttonVariants.ghost, 'px-4 py-2 text-body-sm')}
              onClick={() => {
                if (!blockedDate) return;
                setAvailability({
                  ...availability,
                  blockedDates: [...new Set([...availability.blockedDates, blockedDate])].sort(),
                });
                setBlockedDate('');
              }}
            >
              Block date
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {availability.blockedDates.map((date) => (
              <li key={date}>
                <button
                  type="button"
                  className="rounded-full border border-neutral-titanium/30 px-3 py-1 text-caption font-body text-neutral-light-gray"
                  onClick={() =>
                    setAvailability({
                      ...availability,
                      blockedDates: availability.blockedDates.filter((entry) => entry !== date),
                    })
                  }
                >
                  {date} Eastern Time · remove
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={cn(buttonVariants.primary, 'mt-6 px-6 py-3 text-body-sm')} onClick={() => void saveAvailability()}>
            Save availability
          </button>
        </div>
      )}
    </section>
  );
}
