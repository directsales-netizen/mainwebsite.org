'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CATALOG_ITEMS } from '@/lib/procurement/catalog';
import { buttonVariants, cardVariants, cn, inputVariants } from '@/design';

interface Props {
  prefillName?: string;
  prefillEmail?: string;
  prefillItemId?: string;
  signedIn?: boolean;
}

export default function ProcurementQuoteForm({
  prefillName = '',
  prefillEmail = '',
  prefillItemId = '',
  signedIn = false,
}: Props) {
  const initialItem = CATALOG_ITEMS.some((item) => item.id === prefillItemId) ? prefillItemId : CATALOG_ITEMS[0].id;
  const [name, setName] = useState(prefillName);
  const [email, setEmail] = useState(prefillEmail);
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [solicitationNumber, setSolicitationNumber] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [orderFrequency, setOrderFrequency] = useState('');
  const [supplyList, setSupplyList] = useState('');
  const [catalogItemId, setCatalogItemId] = useState(initialItem);
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  const selected = useMemo(() => CATALOG_ITEMS.find((item) => item.id === catalogItemId), [catalogItemId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const qty = Number.parseInt(quantity, 10);
    const list = supplyList.trim();
    if (!list && (!Number.isInteger(qty) || qty < 1)) {
      setError('Enter a quantity of at least 1, or paste a supply list.');
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          organization,
          solicitationNumber,
          deliveryLocation,
          neededBy,
          orderFrequency,
          supplyList: list,
          notes,
          website,
          items: list && (!Number.isInteger(qty) || qty < 1) ? [] : [{ catalogItemId, quantity: qty }],
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { reference?: string; stored?: boolean; error?: string }
        | null;
      if (!response.ok || !data?.reference || data.stored !== true) {
        setError(data?.error ?? 'We could not store your request. Please try again or email directsales@premiumtechnoir.org.');
        return;
      }
      setReference(data.reference);
    } catch {
      setError('We could not store your request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (reference) {
    return (
      <div className={cn(cardVariants.base, 'text-center')} role="status">
        <h2 className="text-h5 font-heading font-semibold text-neutral-white">Quote request received</h2>
        <p className="mt-2 text-body-sm font-body text-neutral-light-gray">
          Reference <strong>{reference}</strong>. The request is stored for our team. We will reply by email with a written quote.
        </p>
        <Link href="/catalog" className={cn(buttonVariants.ghost, 'mt-6 inline-flex px-5 py-3 text-body-sm')}>
          Back to catalog
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={cn(cardVariants.base, 'flex flex-col gap-4')} noValidate>
      {!signedIn && (
        <p className="text-body-sm font-body text-neutral-light-gray">
          You can submit as a guest, or{' '}
          <Link href="/register?from=/quote" className="font-semibold text-accent-primary hover:underline">
            create a free account
          </Link>{' '}
          with email and password. No paid signup is required.
        </p>
      )}

      <div className="grid gap-4 tablet:grid-cols-2">
        <div>
          <label htmlFor="pq-name" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Full name
          </label>
          <input id="pq-name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputVariants.base} />
        </div>
        <div>
          <label htmlFor="pq-org" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Agency or organization
          </label>
          <input id="pq-org" autoComplete="organization" value={organization} onChange={(e) => setOrganization(e.target.value)} className={inputVariants.base} />
        </div>
      </div>

      <div className="grid gap-4 tablet:grid-cols-2">
        <div>
          <label htmlFor="pq-email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Email
          </label>
          <input id="pq-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputVariants.base} />
        </div>
        <div>
          <label htmlFor="pq-phone" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Phone (optional)
          </label>
          <input id="pq-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputVariants.base} />
        </div>
      </div>

      <div>
        <label htmlFor="pq-item" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Supply category
        </label>
        <select id="pq-item" value={catalogItemId} onChange={(e) => setCatalogItemId(e.target.value)} className={inputVariants.base}>
          {CATALOG_ITEMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {selected && <p className="mt-2 text-body-sm font-body text-neutral-silver">{selected.summary}</p>}
      </div>

      <div className="grid gap-4 tablet:grid-cols-2">
        <div>
          <label htmlFor="pq-qty" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Quantity
          </label>
          <input id="pq-qty" type="number" min={1} max={10000} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputVariants.base} />
        </div>
        <div>
          <label htmlFor="pq-sol" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Solicitation number (optional)
          </label>
          <input id="pq-sol" value={solicitationNumber} onChange={(e) => setSolicitationNumber(e.target.value)} className={inputVariants.base} />
        </div>
      </div>

      <div className="grid gap-4 tablet:grid-cols-2">
        <div>
          <label htmlFor="pq-delivery" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Delivery location
          </label>
          <input id="pq-delivery" value={deliveryLocation} onChange={(e) => setDeliveryLocation(e.target.value)} className={inputVariants.base} />
        </div>
        <div>
          <label htmlFor="pq-needed" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Needed-by date
          </label>
          <input id="pq-needed" type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputVariants.base} />
        </div>
      </div>

      <div>
        <label htmlFor="pq-frequency" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Order frequency (optional)
        </label>
        <select id="pq-frequency" value={orderFrequency} onChange={(e) => setOrderFrequency(e.target.value)} className={inputVariants.base}>
          <option value="">One-time request</option>
          <option value="Weekly">Weekly</option>
          <option value="Monthly">Monthly</option>
          <option value="Quarterly">Quarterly</option>
          <option value="As needed">As needed</option>
        </select>
      </div>

      <div>
        <label htmlFor="pq-supply-list" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Supply list (optional)
        </label>
        <textarea
          id="pq-supply-list"
          rows={5}
          value={supplyList}
          onChange={(e) => setSupplyList(e.target.value)}
          placeholder="Paste a multi-item supply list, quantities, and any specification notes."
          className={cn(inputVariants.base, 'resize-y')}
        />
      </div>

      <div>
        <label htmlFor="pq-notes" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
          Specifications or notes
        </label>
        <textarea id="pq-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(inputVariants.base, 'resize-y')} />
      </div>

      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="pq-website">Website</label>
        <input id="pq-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {error && (
        <p role="alert" className="text-body-sm font-body text-error">
          {error}
        </p>
      )}

      <button type="submit" disabled={isSubmitting} className={cn(buttonVariants.primary, 'self-start px-6 py-3 text-body-md')}>
        {isSubmitting ? 'Sending…' : 'Submit quote request'}
      </button>
    </form>
  );
}
