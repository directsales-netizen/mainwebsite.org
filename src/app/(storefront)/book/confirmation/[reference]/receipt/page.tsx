import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PrintButton from '@/components/PrintButton';
import { getBookingForClient } from '@/lib/booking/service';
import { FORMAT_LABELS, STATUS_LABELS, TOPIC_LABELS } from '@/lib/booking/types';
import { formatEtDateTime } from '@/lib/booking/timezone';
import { getBusinessSettings } from '@/lib/admin/settings';

export const metadata: Metadata = {
  title: 'Booking receipt — Premium TechNoir',
  robots: { index: false, follow: false },
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 text-sm">
      <span>{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

/**
 * Printable receipt for a booking request. Reachable only by reference, the
 * same access model as the confirmation page it is linked from.
 */
export default async function BookingReceiptPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const [booking, settings] = await Promise.all([getBookingForClient(reference.toUpperCase()), getBusinessSettings()]);
  if (!booking) notFound();

  const when = booking.scheduledStartUtc ? formatEtDateTime(booking.scheduledStartUtc) : 'Email consultation (no live time slot)';
  const submitted = formatEtDateTime(booking.createdAt);

  return (
    <div className="mx-auto my-10 max-w-xl bg-white p-10 text-black print:my-0 print:p-0">
      <PrintButton />
      <div className="text-center">
        <h1 className="text-2xl font-bold">{settings.businessName}</h1>
        <p className="mt-1 text-sm font-bold uppercase tracking-widest text-neutral-600">Booking Receipt</p>
      </div>

      <div className="mt-8 space-y-1">
        <Row label="Reference" value={booking.referenceId} />
        <Row label="Submitted" value={submitted} />
        <Row label="Status" value={STATUS_LABELS[booking.status]} />
      </div>

      <div className="mt-6 space-y-1 border-t-2 border-black pt-4">
        <Row label="Name" value={booking.name} />
        <Row label="Email" value={booking.email} />
        {booking.phone && <Row label="Phone" value={booking.phone} />}
        <Row label="Booking type" value={TOPIC_LABELS[booking.topic]} />
        <Row label="Format" value={FORMAT_LABELS[booking.format]} />
        {booking.durationMinutes ? <Row label="Duration" value={`${booking.durationMinutes} minutes`} /> : null}
        <Row label="When" value={when} />
      </div>

      <div className="mt-2 flex justify-between border-t-2 border-black pt-2 text-lg font-bold">
        <span>Amount charged</span>
        <span>$0.00</span>
      </div>

      <p className="mt-10 text-center text-xs text-neutral-600">
        No payment is collected for a booking request. All times are Eastern Time (America/New_York). Questions:{' '}
        {settings.supportEmail || 'directsales@premiumtechnoir.org'}. Reference: {booking.referenceId}.
      </p>
    </div>
  );
}
