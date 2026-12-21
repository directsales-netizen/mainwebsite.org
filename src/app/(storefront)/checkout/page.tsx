import type { Metadata } from 'next';
import { getCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { getBusinessSettings } from '@/lib/admin/settings';
import { isPaysafeConfigured } from '@/lib/paysafe/client';
import { isPendingCheckoutStorageDurable } from '@/lib/checkout/pendingCheckouts';
import { stripeCheckoutGate, isLiveStripeCheckoutEnabled } from '@/lib/stripe/mode';
import { spacing, cn } from '@/design';
import StripeKeyNotice from '@/components/checkout/StripeKeyNotice';
import CheckoutClient from './CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout — Premium TechNoir',
  description: 'Complete your purchase.',
};

export default async function CheckoutPage() {
  const [session, settings] = await Promise.all([getCustomerSession(), getBusinessSettings()]);
  const account = session ? await findCustomerAccountByEmail(session.sub) : null;
  // Embedded Stripe Elements needs the publishable key; hosted Stripe Checkout
  // only needs a usable secret key (test, or live with live checkout enabled).
  const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
  const hostedStripeEnabled = stripeCheckoutGate() === 'ok';
  const liveCheckout = isLiveStripeCheckoutEnabled();
  const durableStorage = await isPendingCheckoutStorageDurable();
  const paypalEnabled = Boolean(
    process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET && process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID
  );
  const paysafeEnabled = isPaysafeConfigured();
  // A visitor should always have a working way to submit their cart. When no
  // provider is configured — or orders cannot be stored durably — use the
  // review/request workflow instead of charging a card.
  const inquiryOnlyMode =
    (settings.inquiryOnlyMode && !liveCheckout) ||
    !durableStorage ||
    (!stripeEnabled && !hostedStripeEnabled && !paypalEnabled && !paysafeEnabled);

  return (
    <section className={cn(spacing.containerPadding, 'mx-auto my-12 max-w-6xl tablet:my-16')}>
      <h1 className="text-h2 font-heading font-bold text-neutral-white">Checkout</h1>
      <div className="mt-8">
        <StripeKeyNotice />
        <CheckoutClient
          isAuthenticated={Boolean(session?.sub)}
          prefillEmail={session?.sub}
          prefillName={account?.name}
          requireAccount={settings.requireAccountForCheckout}
          ordersPaused={settings.ordersPaused}
          inquiryOnlyMode={inquiryOnlyMode}
          stripeEnabled={stripeEnabled}
          hostedStripeEnabled={hostedStripeEnabled}
          paypalEnabled={paypalEnabled}
          paysafeEnabled={paysafeEnabled}
          supportEmail={settings.supportEmail}
          supportPhone={settings.supportPhone}
          businessHours={settings.businessHours}
        />
      </div>
    </section>
  );
}
