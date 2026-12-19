import type { Metadata } from 'next';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { CartProvider } from '@/lib/cart/CartContext';

export const metadata: Metadata = {
  title: 'Booking Review — Premium TechNoir',
  robots: { index: false, follow: false },
};

export default function BookingAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider ordersPaused={false}>
      <div className="relative isolate min-h-screen overflow-x-hidden bg-bg-primary">
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navigation />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <Footer />
        </div>
      </div>
    </CartProvider>
  );
}
