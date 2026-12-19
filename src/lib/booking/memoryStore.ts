import { globalBox, globalSingleton } from '@/lib/globalStore';
import { DEFAULT_AVAILABILITY } from './defaults';
import type { AvailabilityConfig, BookingRecord } from './types';

const bookings = globalSingleton('clientBookings', (): BookingRecord[] => []);
const availabilityBox = globalBox('clientBookingAvailability', (): AvailabilityConfig =>
  structuredClone(DEFAULT_AVAILABILITY)
);

export function resetMemoryBookingStore(): void {
  bookings.splice(0, bookings.length);
  availabilityBox.current = structuredClone(DEFAULT_AVAILABILITY);
}

export async function memoryListBookings(): Promise<BookingRecord[]> {
  return [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function memoryGetBookingByReference(referenceId: string): Promise<BookingRecord | null> {
  return bookings.find((booking) => booking.referenceId === referenceId) ?? null;
}

export async function memoryGetBookingById(id: string): Promise<BookingRecord | null> {
  return bookings.find((booking) => booking.id === id) ?? null;
}

export async function memoryInsertBooking(booking: BookingRecord): Promise<BookingRecord> {
  if (booking.scheduledStartUtc) {
    const conflict = bookings.find(
      (existing) =>
        existing.scheduledStartUtc === booking.scheduledStartUtc &&
        (existing.status === 'pending' || existing.status === 'confirmed')
    );
    if (conflict) {
      throw new Error('SLOT_TAKEN');
    }
  }
  bookings.push(booking);
  return booking;
}

export async function memoryUpdateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord | null> {
  const booking = bookings.find((entry) => entry.id === id);
  if (!booking) return null;
  Object.assign(booking, patch, { updatedAt: new Date().toISOString() });
  return booking;
}

export async function memoryGetAvailability(): Promise<AvailabilityConfig> {
  return structuredClone(availabilityBox.current);
}

export async function memorySetAvailability(config: AvailabilityConfig): Promise<AvailabilityConfig> {
  availabilityBox.current = structuredClone(config);
  return memoryGetAvailability();
}
