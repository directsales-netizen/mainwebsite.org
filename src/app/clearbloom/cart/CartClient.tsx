'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCart } from '@/lib/cart/CartContext';
import ClearBloomPrice from '@/components/clearbloom/Price';
import { LIVE_FISH_SHIPPING_NOTE, type FulfillmentType, type ShippingOptionId } from '@/lib/clearbloom/fulfillment';
import { isLocalDeliveryZip } from '@/lib/clearbloom/deliveryZips';
import { readFulfillmentChoice, writeFulfillmentChoice } from '@/lib/clearbloom/fulfillmentStorage';

export default function ClearBloomCartClient({ allowedZips }: { allowedZips: string[] }) {
  const { items, removeItem, setQuantity } = useCart();
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('shipping');
  const [shippingOption, setShippingOption] = useState<ShippingOptionId>('standard');
  const [zip, setZip] = useState('');
  const [zipError, setZipError] = useState<string | null>(null);

  const containsLiveFish = items.some((item) => item.liveAnimal);
  const effectiveShippingOption: ShippingOptionId =
    containsLiveFish && fulfillmentType === 'shipping' ? 'live-overnight' : shippingOption;

  useEffect(() => {
    const saved = readFulfillmentChoice();
    if (!saved) return;
    // Restore the cart fulfillment choice after mount so SSR markup stays stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFulfillmentType(saved.fulfillmentType);
    if (saved.shippingOption) setShippingOption(saved.shippingOption);
    if (saved.zip) setZip(saved.zip);
  }, []);

  const canCheckout = useMemo(() => {
    if (items.length === 0) return false;
    if (fulfillmentType === 'local_delivery') return isLocalDeliveryZip(zip, allowedZips);
    if (containsLiveFish) return effectiveShippingOption === 'live-overnight';
    return true;
  }, [items.length, fulfillmentType, zip, allowedZips, containsLiveFish, effectiveShippingOption]);

  function persistAndContinue() {
    if (fulfillmentType === 'local_delivery' && !isLocalDeliveryZip(zip, allowedZips)) {
      setZipError('Local delivery is only available for configured Hialeah and Miami-area ZIP codes.');
      return;
    }
    setZipError(null);
    writeFulfillmentChoice({
      fulfillmentType,
      shippingOption: fulfillmentType === 'shipping' ? effectiveShippingOption : undefined,
      zip: zip || undefined,
    });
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
    <div className="cb-grid cb-grid-2" style={{ marginTop: '1.25rem' }}>
      <div className="cb-grid">
        {items.map((item) => (
          <div key={item.productId} className="cb-card">
            {item.sample && <span className="cb-sample">SAMPLE</span>}
            <h2 style={{ marginTop: '0.5rem' }}>{item.title}</h2>
            <p className="cb-muted">
              <ClearBloomPrice price={item.price} sample={item.sample} />
            </p>
            <div className="cb-actions">
              <button type="button" className="cb-btn-secondary cb-focus" onClick={() => setQuantity(item.productId, item.quantity - 1)}>
                Decrease
              </button>
              <span>Qty {item.quantity}</span>
              <button type="button" className="cb-btn-secondary cb-focus" onClick={() => setQuantity(item.productId, item.quantity + 1)}>
                Increase
              </button>
              <button type="button" className="cb-btn-secondary cb-focus" onClick={() => removeItem(item.productId)}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <aside className="cb-card">
        <h2>Fulfillment</h2>
        <p className="cb-muted">Choose local delivery or shipping before checkout.</p>
        <div className="cb-choice" style={{ marginTop: '0.9rem' }}>
          <label>
            <input
              type="radio"
              name="fulfillment"
              checked={fulfillmentType === 'local_delivery'}
              onChange={() => setFulfillmentType('local_delivery')}
            />
            <span>
              <strong>Local delivery</strong>
              <br />
              Hialeah and Miami-area ZIP codes only.
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="fulfillment"
              checked={fulfillmentType === 'shipping'}
              onChange={() => setFulfillmentType('shipping')}
            />
            <span>
              <strong>Shipping</strong>
              <br />
              Available outside the local delivery area.
            </span>
          </label>
        </div>

        {fulfillmentType === 'local_delivery' && (
          <div style={{ marginTop: '1rem' }}>
            <label className="cb-label" htmlFor="cb-zip">
              Delivery ZIP
            </label>
            <input
              id="cb-zip"
              className="cb-field cb-focus"
              inputMode="numeric"
              autoComplete="postal-code"
              value={zip}
              onChange={(event) => setZip(event.target.value)}
            />
            {zipError && <p className="cb-error">{zipError}</p>}
          </div>
        )}

        {fulfillmentType === 'shipping' && (
          <div style={{ marginTop: '1rem' }}>
            <label className="cb-label" htmlFor="cb-ship-option">
              Shipping option
            </label>
            <select
              id="cb-ship-option"
              className="cb-select cb-focus"
              value={effectiveShippingOption}
              onChange={(event) => setShippingOption(event.target.value as ShippingOptionId)}
              disabled={containsLiveFish}
            >
              {!containsLiveFish && <option value="standard">Standard shipping</option>}
              <option value="live-overnight">Live-fish overnight shipping</option>
            </select>
            {containsLiveFish && <p className="cb-muted" style={{ marginTop: '0.7rem' }}>{LIVE_FISH_SHIPPING_NOTE}</p>}
          </div>
        )}

        <p className="cb-muted" style={{ marginTop: '1rem' }}>
          SAMPLE listings cannot be purchased until real prices are added. You can still review fulfillment here.
        </p>

        <Link
          href="/clearbloom/checkout"
          className="cb-btn cb-focus"
          style={{ marginTop: '1rem', width: '100%', pointerEvents: canCheckout ? 'auto' : 'none', opacity: canCheckout ? 1 : 0.55 }}
          aria-disabled={!canCheckout}
          onClick={(event) => {
            persistAndContinue();
            if (!canCheckout) event.preventDefault();
          }}
        >
          Continue to checkout
        </Link>
      </aside>
    </div>
  );
}
