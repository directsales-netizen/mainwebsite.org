import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateBooking, isSafeMeetLink } from '../src/lib/booking/validation.ts';
import { generateSlotsForDate, isSlotBookable } from '../src/lib/booking/slots.ts';
import { DEFAULT_AVAILABILITY } from '../src/lib/booking/defaults.ts';
import { etWallTimeToUtc, formatEtDateTime, weekdayForEtDate } from '../src/lib/booking/timezone.ts';
import { buildBookingIcs } from '../src/lib/booking/ics.ts';
import { TOPIC_LABELS } from '../src/lib/booking/types.ts';
import { buildOwnerEmailDraft } from '../src/lib/booking/emailDraft.ts';
import { bookingsToCsv, bookingsToJson } from '../src/lib/booking/export.ts';
import { resetMemoryBookingStore } from '../src/lib/booking/memoryStore.ts';
import {
  createBookingRequest,
  getPublicAvailability,
  listBookingsForOwner,
  reviewBooking,
  updateAvailability,
} from '../src/lib/booking/service.ts';
import {
  createOwnerSessionToken,
  isOwnerPasscodeConfigured,
  verifyOwnerPasscode,
  verifyOwnerSessionToken,
} from '../src/lib/booking/auth.ts';

process.env.BOOKING_STORE = 'memory';

function nextWeekdayDate(targetWeekday) {
  const now = new Date();
  for (let offset = 1; offset <= 14; offset += 1) {
    const candidate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const key = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(candidate);
    if (weekdayForEtDate(key) === targetWeekday) return key;
  }
  throw new Error('Unable to find a future weekday');
}

beforeEach(() => {
  resetMemoryBookingStore();
  process.env.BOOKING_STORE = 'memory';
});

test('validation: video requires name and email', () => {
  const missing = validateCreateBooking({ format: 'video', topic: 'general_business', date: '2026-12-21', time: '10:00' });
  assert.equal(missing.ok, false);
  const ok = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    date: '2026-12-21',
    time: '10:00',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.durationMinutes, 30);
});

test('validation: phone requires a phone number and 15 or 30 minutes', () => {
  const missingPhone = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'phone',
    topic: 'availability_pricing',
    durationMinutes: 15,
    date: '2026-12-21',
    time: '10:00',
  });
  assert.equal(missingPhone.ok, false);
  const ok = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    phone: '7865550100',
    format: 'phone',
    topic: 'availability_pricing',
    durationMinutes: 15,
    date: '2026-12-21',
    time: '10:00',
  });
  assert.equal(ok.ok, true);
});

test('validation: email consultation requires topic details', () => {
  const short = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'government_procurement',
    details: 'short',
  });
  assert.equal(short.ok, false);
  const ok = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'government_procurement',
    details: 'Please advise on procurement documentation for refurbished laptops.',
    preferredResponseWindow: 'Weekday mornings Eastern Time',
  });
  assert.equal(ok.ok, true);
});

test('validation: accepts the Appointment Consultation booking type', () => {
  const result = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'appointment_consultation',
    date: nextWeekdayDate(2),
    time: '10:00',
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.topic, 'appointment_consultation');
  assert.equal(TOPIC_LABELS.appointment_consultation, 'Appointment Consultation');
});

test('validation: rejects unverified topics', () => {
  const result = validateCreateBooking({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'repair_sla',
    details: 'Need a guaranteed same-day repair window.',
  });
  assert.equal(result.ok, false);
});

test('slots: default weekday hours are 9:00-17:00 Eastern Time in 30-minute steps', () => {
  const monday = nextWeekdayDate(1);
  const slots = generateSlotsForDate(monday, DEFAULT_AVAILABILITY, [], 30, new Date('2020-01-01T00:00:00Z'));
  assert.equal(slots[0].startEt.endsWith('09:00 Eastern Time'), true);
  assert.equal(slots.at(-1).startEt.includes('16:30'), true);
  assert.equal(slots.length, 16);
  assert.match(formatEtDateTime(slots[0].startUtc), /E[SD]T|GMT-5|GMT-4|ET/);
});

test('slots: Sunday is closed by default and blocked dates hide slots', () => {
  const sunday = nextWeekdayDate(0);
  assert.equal(generateSlotsForDate(sunday, DEFAULT_AVAILABILITY, [], 30).length, 0);
  const monday = nextWeekdayDate(1);
  const blocked = { ...DEFAULT_AVAILABILITY, blockedDates: [monday] };
  assert.equal(generateSlotsForDate(monday, blocked, [], 30).length, 0);
});

test('booking: creates pending video, phone, and email requests', async () => {
  const monday = nextWeekdayDate(1);
  const video = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    durationMinutes: 30,
    date: monday,
    time: '10:00',
    notes: 'Need help choosing a laptop.',
  });
  assert.match(video.referenceId, /^PTN-BK-[A-Z0-9]{6}$/);
  assert.equal(video.status, 'pending');
  assert.equal(video.format, 'video');

  const phone = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    phone: '7865550100',
    format: 'phone',
    topic: 'availability_pricing',
    durationMinutes: 15,
    date: monday,
    time: '11:00',
  });
  assert.equal(phone.status, 'pending');
  assert.equal(phone.durationMinutes, 15);

  const email = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'general_business',
    details: 'I would like to discuss a business hardware refresh.',
  });
  assert.equal(email.status, 'pending');
  assert.equal(email.scheduledStartUtc, null);
});

test('booking: pending and confirmed slots cannot be double-booked', async () => {
  const monday = nextWeekdayDate(1);
  await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'general_business',
    date: monday,
    time: '10:00',
  });
  await assert.rejects(
    () =>
      createBookingRequest({
        name: 'Jamie Chen',
        email: 'jamie@example.com',
        format: 'phone',
        topic: 'general_business',
        phone: '7865550199',
        durationMinutes: 30,
        date: monday,
        time: '10:00',
      }),
    /no longer available/
  );

  const slots = await getPublicAvailability(monday, 30);
  const ten = slots.find((slot) => slot.startEt.includes('10:00'));
  assert.equal(ten.available, false);
});

test('booking: declining a slot frees it for a new request', async () => {
  const monday = nextWeekdayDate(1);
  const first = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'general_business',
    date: monday,
    time: '13:00',
  });
  await reviewBooking(first.id, 'decline');
  const second = await createBookingRequest({
    name: 'Jamie Chen',
    email: 'jamie@example.com',
    format: 'video',
    topic: 'general_business',
    date: monday,
    time: '13:00',
  });
  assert.equal(second.status, 'pending');
});

test('ics: export includes reference, Eastern Time zone, and tentative status', async () => {
  const monday = nextWeekdayDate(1);
  const booking = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    date: monday,
    time: '09:30',
  });
  const ics = buildBookingIcs(booking);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, new RegExp(booking.referenceId));
  assert.match(ics, /America\/New_York/);
  assert.match(ics, /STATUS:TENTATIVE/);
  assert.match(ics, /DTSTART:\d{8}T\d{6}Z/);
});

test('ics: email consultations do not invent a meeting slot or Meet link', async () => {
  const booking = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'general_business',
    details: 'I would like to discuss a business hardware refresh.',
  });
  const ics = buildBookingIcs(booking);
  assert.match(ics, /DTSTART;VALUE=DATE:\d{8}/);
  assert.doesNotMatch(ics, /Google Meet/);
});

test('email draft: video format does not repeat the duration', async () => {
  const monday = nextWeekdayDate(1);
  const booking = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    date: monday,
    time: '10:00',
  });
  const draft = buildOwnerEmailDraft(booking);
  assert.equal((draft.body.match(/30 min/g) ?? []).length, 1);
});

test('admin auth: locked until OWNER_PASSCODE is set, then session tokens verify', async () => {
  const previous = process.env.OWNER_PASSCODE;
  delete process.env.OWNER_PASSCODE;
  assert.equal(isOwnerPasscodeConfigured(), false);
  assert.equal(verifyOwnerPasscode('anything'), false);
  assert.equal(await createOwnerSessionToken(), null);

  process.env.OWNER_PASSCODE = 'preview-owner-pass';
  assert.equal(isOwnerPasscodeConfigured(), true);
  assert.equal(verifyOwnerPasscode('wrong'), false);
  assert.equal(verifyOwnerPasscode('preview-owner-pass'), true);
  const token = await createOwnerSessionToken();
  assert.equal(await verifyOwnerSessionToken(token), true);
  assert.equal(await verifyOwnerSessionToken('booking-admin|1|deadbeef'), false);

  if (previous === undefined) delete process.env.OWNER_PASSCODE;
  else process.env.OWNER_PASSCODE = previous;
});

test('admin review: confirm, decline, complete, and Meet link validation', async () => {
  const monday = nextWeekdayDate(1);
  const booking = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    date: monday,
    time: '14:00',
  });

  await assert.rejects(() => reviewBooking(booking.id, 'confirm', { meetLink: 'https://example.com/not-meet' }), /meet.google.com/);
  const confirmed = await reviewBooking(booking.id, 'confirm', {
    meetLink: 'https://meet.google.com/abc-defg-hij',
    ownerNote: 'Looking forward to speaking.',
  });
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.meetLink, 'https://meet.google.com/abc-defg-hij');

  const completed = await reviewBooking(booking.id, 'complete');
  assert.equal(completed.status, 'completed');

  const other = await createBookingRequest({
    name: 'Jamie Chen',
    email: 'jamie@example.com',
    format: 'email',
    topic: 'general_business',
    details: 'Please share current business purchasing options.',
  });
  const declined = await reviewBooking(other.id, 'decline');
  assert.equal(declined.status, 'declined');
});

test('admin filters and export include required handoff fields', async () => {
  const monday = nextWeekdayDate(1);
  await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'video',
    topic: 'refurbished_electronics',
    date: monday,
    time: '15:00',
    notes: 'Need a 14-inch laptop.',
  });
  const pendingVideo = await listBookingsForOwner({ status: 'pending', format: 'video', query: 'Alex' });
  assert.equal(pendingVideo.length, 1);
  const csv = bookingsToCsv(pendingVideo);
  const json = JSON.parse(bookingsToJson(pendingVideo));
  assert.match(csv, /reference_id,name,email,phone,format,topic,scheduled_start_et,status,notes,created_at/);
  assert.equal(json[0].name, 'Alex Rivera');
  assert.equal(json[0].status, 'pending');
});

test('availability updates persist weekday hours and blocked dates', async () => {
  const monday = nextWeekdayDate(1);
  const updated = await updateAvailability({
    weeklyHours: DEFAULT_AVAILABILITY.weeklyHours.map((day) =>
      day.weekday === 1 ? { ...day, start: '10:00', end: '12:00' } : day
    ),
    blockedDates: [],
    slotMinutes: 30,
  });
  assert.equal(updated.weeklyHours.find((day) => day.weekday === 1).start, '10:00');
  const slots = await getPublicAvailability(monday, 30);
  assert.equal(slots[0].startEt.includes('10:00'), true);
  assert.equal(slots.at(-1).startEt.includes('11:30'), true);

  await updateAvailability({ ...updated, blockedDates: [monday] });
  assert.equal((await getPublicAvailability(monday, 30)).length, 0);
});

test('email draft is signed by the Owner & Managing Member and is copyable', async () => {
  const booking = await createBookingRequest({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    format: 'email',
    topic: 'government_procurement',
    details: 'Need procurement contact details for a pending solicitation.',
  });
  const draft = buildOwnerEmailDraft(booking);
  assert.match(draft.body, /Daniela Miranda/);
  assert.match(draft.body, /Owner & Managing Member/);
  assert.match(draft.body, /Premium TechNoir LLC/);
  assert.doesNotMatch(draft.body, /CEO|Chief Executive Officer|Officer/);
  assert.match(draft.mailto, /^mailto:/);
  assert.equal(isSafeMeetLink('https://meet.google.com/xyz-abcd-efg'), true);
});

test('timezone conversion keeps 10:00 Eastern as a labeled Eastern Time instant', () => {
  const utc = etWallTimeToUtc('2026-12-21', '10:00');
  assert.ok(utc);
  assert.match(formatEtDateTime(utc.toISOString()), /10:00/);
  const bookable = isSlotBookable('2026-12-21', '10:00', DEFAULT_AVAILABILITY, [], 30, new Date('2026-12-01T00:00:00Z'));
  assert.equal(bookable.ok, true);
});
