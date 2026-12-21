import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonVariants, cardVariants, spacing, cn } from '@/design';
import { getBookingForClient } from '@/lib/booking/service';
import { FORMAT_LABELS, STATUS_LABELS, TOPIC_LABELS } from '@/lib/booking/types';
import { formatEtDateTime } from '@/lib/booking/timezone';

export const metadata: Metadata = {
  title: 'Booking request received — Premium TechNoir',
  robots: { index: false, follow: false },
};

export default async function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const booking = await getBookingForClient(reference.toUpperCase());
  if (!booking) notFound();

  const when = booking.scheduledStartUtc
    ? formatEtDateTime(booking.scheduledStartUtc)
    : 'Email consultation — no live time slot';

  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">
        Booking request
      </p>
      <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Request received</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        Your reference is <strong className="text-neutral-white">{booking.referenceId}</strong>. Status:{' '}
        <strong className="text-neutral-white">{STATUS_LABELS[booking.status]}</strong>. No email is sent
        automatically, and no payment is collected for this request.
      </p>

      <div className={cn(cardVariants.base, 'mt-8')}>
        <dl className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
          <div>
            <dt className="text-label-sm font-body text-neutral-silver">Name</dt>
            <dd className="text-body-md font-body text-neutral-white">{booking.name}</dd>
          </div>
          <div>
            <dt className="text-label-sm font-body text-neutral-silver">Email</dt>
            <dd className="text-body-md font-body text-neutral-white">{booking.email}</dd>
          </div>
          {booking.phone && (
            <div>
              <dt className="text-label-sm font-body text-neutral-silver">Phone</dt>
              <dd className="text-body-md font-body text-neutral-white">{booking.phone}</dd>
            </div>
          )}
          <div>
            <dt className="text-label-sm font-body text-neutral-silver">Format</dt>
            <dd className="text-body-md font-body text-neutral-white">{FORMAT_LABELS[booking.format]}</dd>
          </div>
          <div>
            <dt className="text-label-sm font-body text-neutral-silver">Booking type</dt>
            <dd className="text-body-md font-body text-neutral-white">{TOPIC_LABELS[booking.topic]}</dd>
          </div>
          <div>
            <dt className="text-label-sm font-body text-neutral-silver">When</dt>
            <dd className="text-body-md font-body text-neutral-white">{when}</dd>
          </div>
          {booking.format === 'video' && (
            <div className="tablet:col-span-2">
              <dt className="text-label-sm font-body text-neutral-silver">Google Meet</dt>
              <dd className="text-body-md font-body text-neutral-white">
                {booking.status === 'confirmed' && booking.meetLink
                  ? booking.meetLink
                  : 'A Meet link is provided once the Owner confirms this request.'}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-6 flex flex-col gap-3 tablet:flex-row">
        {booking.format !== 'email' ? (
          <a
            href={`/api/booking/${booking.referenceId}/ics`}
            className={cn(buttonVariants.primary, 'inline-flex items-center justify-center px-6 py-3 text-body-sm')}
          >
            Download calendar file (.ics)
          </a>
        ) : null}
        <a
          href={`/book/confirmation/${booking.referenceId}/receipt`}
          target="_blank"
          rel="noreferrer"
          className={cn(
            booking.format === 'email' ? buttonVariants.primary : buttonVariants.ghost,
            'inline-flex items-center justify-center px-6 py-3 text-body-sm'
          )}
        >
          View receipt
        </a>
        <Link
          href="/book"
          className={cn(buttonVariants.ghost, 'inline-flex items-center justify-center px-6 py-3 text-body-sm')}
        >
          Submit another request
        </Link>
      </div>

      <p className="mt-8 text-body-sm font-body text-neutral-silver">
        Privacy notice: this confirmation shows only the details submitted with this reference. Contact
        information is used to review the request. All dates and times are Eastern Time (America/New_York).
        Questions: directsales@premiumtechnoir.org.
      </p>
    </section>
  );
}
