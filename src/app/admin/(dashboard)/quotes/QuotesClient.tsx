'use client';

import { useState } from 'react';
import { buttonVariants, cn, spacing } from '@/design';
import { adminFetch, extractAdminErrorMessage } from '@/lib/admin/adminFetch';
import { TextField, TextareaField } from '@/components/admin/FormFields';
import EmptyState from '@/components/admin/EmptyState';
import type { ApprovedQuote } from '@/lib/checkout/approvedQuotes';

const currency = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function QuotesClient({ initialQuotes }: { initialQuotes: ApprovedQuote[] }) {
  const [quotes, setQuotes] = useState(initialQuotes);
  const [organization, setOrganization] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await adminFetch('/api/admin/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organization, contactName, email, description, amount }),
    });
    if (!response.ok) {
      setError(await extractAdminErrorMessage(response, 'Could not save this quote.'));
      setPending(false);
      return;
    }
    const data = (await response.json()) as { quote: ApprovedQuote };
    setQuotes((current) => [data.quote, ...current]);
    setOrganization('');
    setContactName('');
    setEmail('');
    setDescription('');
    setAmount('');
    setPending(false);
  }

  async function handleVoid(reference: string) {
    if (!window.confirm(`Void ${reference}? The customer will not be able to pay it.`)) return;
    setError(null);
    const response = await adminFetch('/api/admin/quotes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference, action: 'void' }),
    });
    if (!response.ok) {
      setError(await extractAdminErrorMessage(response, 'Could not void this quote.'));
      return;
    }
    const data = (await response.json()) as { quote: ApprovedQuote };
    setQuotes((current) => current.map((quote) => (quote.reference === data.quote.reference ? data.quote : quote)));
  }

  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(reference);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 rounded-lg border border-neutral-titanium/20 p-5 tablet:grid-cols-2">
        <TextField id="quote-org" label="Organization" value={organization} onChange={setOrganization} required />
        <TextField id="quote-contact" label="Contact name" value={contactName} onChange={setContactName} required />
        <TextField id="quote-email" label="Billing email" value={email} onChange={setEmail} type="email" required />
        <TextField id="quote-amount" label="Approved total (USD)" value={amount} onChange={setAmount} placeholder="4800.00" required />
        <div className="tablet:col-span-2">
          <TextareaField id="quote-description" label="What the invoice covers" value={description} onChange={setDescription} rows={3} />
        </div>
        {error && (
          <p role="alert" className="text-body-sm font-body text-error tablet:col-span-2">
            {error}
          </p>
        )}
        <div className="tablet:col-span-2">
          <button type="submit" disabled={pending} className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
            {pending ? 'Saving…' : 'Issue quote reference'}
          </button>
        </div>
      </form>

      {quotes.length === 0 ? (
        <EmptyState title="No quotes yet" description="Issue a reference, then send it to the customer with the billing email. They request a plan at /pay." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-body-sm font-body">
            <caption className="sr-only">Approved quotes</caption>
            <thead>
              <tr className="border-b border-neutral-titanium/20 text-caption text-neutral-silver">
                <th scope="col" className="px-3 py-2 font-medium">Reference</th>
                <th scope="col" className="px-3 py-2 font-medium">Organization</th>
                <th scope="col" className="px-3 py-2 font-medium">Total</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((quote) => (
                <tr key={quote.reference} className="border-b border-neutral-titanium/10 text-neutral-white">
                  <th scope="row" className="px-3 py-3 font-heading font-semibold">
                    <span className="block">{quote.reference}</span>
                    <span className="mt-1 block text-caption font-body font-normal text-neutral-silver">{quote.email}</span>
                  </th>
                  <td className="px-3 py-3">
                    <span className="block">{quote.organization}</span>
                    <span className="mt-1 block text-caption text-neutral-silver">{quote.description}</span>
                  </td>
                  <td className="px-3 py-3">{currency(quote.amountCents)}</td>
                  <td className="px-3 py-3 capitalize">{quote.status}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => copyReference(quote.reference)} className={cn(buttonVariants.ghost, 'px-3 py-1.5 text-caption')}>
                        {copied === quote.reference ? 'Copied' : 'Copy reference'}
                      </button>
                      {quote.status === 'approved' && (
                        <button type="button" onClick={() => handleVoid(quote.reference)} className={cn(buttonVariants.ghost, 'px-3 py-1.5 text-caption')}>
                          Void
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
