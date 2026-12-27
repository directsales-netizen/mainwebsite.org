'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCart } from '@/lib/cart/CartContext';
import { LIVE_FISH_SHIPPING_NOTE, type FulfillmentType, type ShippingOptionId } from '@/lib/clearbloom/fulfillment';
import { isLocalDeliveryZip } from '@/lib/clearbloom/deliveryZips';
import { readFulfillmentChoice, writeFulfillmentChoice } from '@/lib/clearbloom/fulfillmentStorage';

interface Props {
  isAuthenticated: boolean;
  prefillEmail?: string;
  prefillName?: string;
  requireAccount: boolean;
  ordersPaused: boolean;
  inquiryOnlyMode: boolean;
  allowedZips: string[];
}

export default function ClearBloomCheckoutClient({
  isAuthenticated,
  prefillEmail,
  prefillName,
  requireAccount,
  ordersPaused,
  inquiryOnlyMode,
  allowedZips,
}: Props) {
  const { items, clear } = useCart();
  const containsLiveFish = items.some((item) => item.liveAnimal);
  const containsSample = items.some((item) => item.sample);

  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('shipping');
  const [shippingOption, setShippingOption] = useState<ShippingOptionId>('standard');
  const [name, setName] = useState(prefillName ?? '');
  const [email, setEmail] = useState(prefillEmail ?? '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('FL');
  const [zip, setZip] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [inquiryId, setInquiryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = readFulfillmentChoice();
    if (!saved) return;
    // Restore the cart fulfillment choice after mount so SSR markup stays stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFulfillmentType(saved.fulfillmentType);
    if (saved.shippingOption) setShippingOption(saved.shippingOption);
    if (saved.zip) setZip(saved.zip);
  }, []);

  const zipOk = fulfillmentType !== 'local_delivery' || isLocalDeliveryZip(zip, allowedZips);

  const canSubmit = useMemo(() => {
    if (items.length === 0 || ordersPaused) return false;
    if (!line1.trim() || !city.trim() || !state.trim() || !zip.trim()) return false;
    if (!isAuthenticated && (!name.trim() || !email.trim())) return false;
    if (!zipOk) return false;
    if (fulfillmentType === 'shipping' && containsLiveFish && shippingOption !== 'live-overnight') return false;
    return true;
  }, [items.length, ordersPaused, line1, city, state, zip, isAuthenticated, name, email, zipOk, fulfillmentType, containsLiveFish, shippingOption]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (containsSample) {
      setError('SAMPLE listings cannot be purchased until real prices are added.');
      return;
    }
    if (fulfillmentType === 'local_delivery' && !isLocalDeliveryZip(zip, allowedZips)) {
      setError('Local delivery is only available for configured Hialeah and Miami-area ZIP codes.');
      return;
    }

    writeFulfillmentChoice({ fulfillmentType, shippingOption, zip });
    setSubmitting(true);

    const payload = {
      items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      email: isAuthenticated ? undefined : email,
      name: isAuthenticated ? undefined : name,
      shippingAddress: { line1, city, state, zip },
      notes,
      store: 'clearbloom',
      fulfillmentType,
      shippingOption: fulfillmentType === 'shipping' ? (containsLiveFish ? 'live-overnight' : shippingOption) : undefined,
    };

    try {
      if (inquiryOnlyMode) {
        const response = await fetch('/api/checkout/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await response.json().catch(() => null)) as { inquiry?: { id: string }; error?: string } | null;
        if (!response.ok || !data?.inquiry) {
          setError(data?.error ?? 'Unable to submit this order request.');
          return;
        }
        setInquiryId(data.inquiry.id);
        clear();
        return;
      }

      const response = await fetch('/api/checkout/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(
        data?.error ??
          'Direct payment is gated by the existing TechNoir checkout safety checks. Use the purchase-request path until payments and order storage are configured.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (inquiryId) {
    return (
      <div className="cb-card" style={{ marginTop: '1.25rem' }}>
        <h2>Request submitted</h2>
        <p>Reference {inquiryId}. The owner can review it in admin.</p>
      </div>
    );
  }

  if (ordersPaused) {
    return <p className="cb-card">Online ordering is temporarily paused.</p>;
  }

  if (requireAccount && !isAuthenticated) {
    return (
      <div className="cb-card" style={{ marginTop: '1.25rem' }}>
        <p>An account is required to check out.</p>
        <Link href="/login?from=/clearbloom/checkout" className="cb-btn cb-focus" style={{ marginTop: '1rem' }}>
          Log in
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="cb-card" style={{ marginTop: '1.25rem' }}>
        <p>Your cart is empty.</p>
        <Link href="/clearbloom/shop" className="cb-btn cb-focus" style={{ marginTop: '1rem' }}>
          Browse the store
        </Link>
      </div>
    );
  }

  return (
    <form className="cb-grid cb-grid-2" style={{ marginTop: '1.25rem' }} onSubmit={handleSubmit}>
      <div className="cb-card">
        <h2>Fulfillment and address</h2>
        <div className="cb-choice" style={{ margin: '0.9rem 0' }}>
          <label>
            <input type="radio" name="fulfillment" checked={fulfillmentType === 'local_delivery'} onChange={() => setFulfillmentType('local_delivery')} />
            <span>Local delivery</span>
          </label>
          <label>
            <input type="radio" name="fulfillment" checked={fulfillmentType === 'shipping'} onChange={() => setFulfillmentType('shipping')} />
            <span>Shipping</span>
          </label>
        </div>

        {!isAuthenticated && (
          <>
            <label className="cb-label" htmlFor="cb-name">Name</label>
            <input id="cb-name" className="cb-field cb-focus" value={name} onChange={(e) => setName(e.target.value)} required />
            <label className="cb-label" htmlFor="cb-email" style={{ marginTop: '0.8rem' }}>Email</label>
            <input id="cb-email" className="cb-field cb-focus" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </>
        )}

        <label className="cb-label" htmlFor="cb-line1" style={{ marginTop: '0.8rem' }}>Address</label>
        <input id="cb-line1" className="cb-field cb-focus" value={line1} onChange={(e) => setLine1(e.target.value)} required />
        <label className="cb-label" htmlFor="cb-city" style={{ marginTop: '0.8rem' }}>City</label>
        <input id="cb-city" className="cb-field cb-focus" value={city} onChange={(e) => setCity(e.target.value)} required />
        <label className="cb-label" htmlFor="cb-state" style={{ marginTop: '0.8rem' }}>State</label>
        <input id="cb-state" className="cb-field cb-focus" value={state} onChange={(e) => setState(e.target.value)} required />
        <label className="cb-label" htmlFor="cb-zip" style={{ marginTop: '0.8rem' }}>ZIP</label>
        <input id="cb-zip" className="cb-field cb-focus" value={zip} onChange={(e) => setZip(e.target.value)} required />
        {fulfillmentType === 'local_delivery' && !zipOk && zip && (
          <p className="cb-error">This ZIP is outside the configured local delivery list.</p>
        )}

        {fulfillmentType === 'shipping' && (
          <>
            <label className="cb-label" htmlFor="cb-option" style={{ marginTop: '0.8rem' }}>Shipping option</label>
            <select
              id="cb-option"
              className="cb-select cb-focus"
              value={containsLiveFish ? 'live-overnight' : shippingOption}
              disabled={containsLiveFish}
              onChange={(e) => setShippingOption(e.target.value as ShippingOptionId)}
            >
              {!containsLiveFish && <option value="standard">Standard shipping</option>}
              <option value="live-overnight">Live-fish overnight shipping</option>
            </select>
            {containsLiveFish && <p className="cb-muted" style={{ marginTop: '0.7rem' }}>{LIVE_FISH_SHIPPING_NOTE}</p>}
          </>
        )}

        <label className="cb-label" htmlFor="cb-notes" style={{ marginTop: '0.8rem' }}>Order notes</label>
        <textarea id="cb-notes" className="cb-textarea cb-focus" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <aside className="cb-card">
        <h2>Order summary</h2>
        <ul>
          {items.map((item) => (
            <li key={item.productId}>
              {item.title} × {item.quantity}
            </li>
          ))}
        </ul>
        {containsSample && (
          <p className="cb-error" style={{ marginTop: '0.8rem' }}>
            SAMPLE listings cannot be purchased until real prices are added.
          </p>
        )}
        <p className="cb-muted" style={{ marginTop: '0.8rem' }}>
          {inquiryOnlyMode
            ? 'Direct card payment stays behind the existing safety gates. This checkout submits a purchase request for owner review.'
            : 'Payment uses the existing TechNoir checkout gates. Live charges stay disabled unless those gates allow them.'}
        </p>
        {error && <p className="cb-error">{error}</p>}
        <button type="submit" className="cb-btn cb-focus" style={{ marginTop: '1rem', width: '100%' }} disabled={!canSubmit || submitting}>
          {submitting ? 'Submitting…' : inquiryOnlyMode ? 'Submit purchase request' : 'Continue to payment'}
        </button>
      </aside>
    </form>
  );
}
