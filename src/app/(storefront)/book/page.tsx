import type { Metadata } from 'next';
import { spacing, cn } from '@/design';
import BookingForm from './BookingForm';

export const metadata: Metadata = {
  title: 'Book a Consultation — Premium TechNoir',
  description:
    'Request a video call, phone call, or email consultation with Premium TechNoir. Every request starts as Pending Confirmation. All times are Eastern Time.',
  alternates: { canonical: '/book' },
};

export default function BookPage() {
  return (
    <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-3xl')}>
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.2em] text-accent-primary">
        Client booking
      </p>
      <h1 className="mt-3 text-h1 font-heading font-bold text-neutral-white">Book a consultation</h1>
      <p className="mt-4 text-body-lg font-body text-neutral-light-gray">
        Request a Google Meet video call, a phone call, or an email consultation. Every request starts as{' '}
        <strong className="text-neutral-white">Pending Confirmation</strong>. Premium TechNoir does not send
        automatic emails or charge for a booking. All dates and times are Eastern Time (America/New_York).
      </p>
      <div className="mt-8">
        <BookingForm />
      </div>
    </section>
  );
}
