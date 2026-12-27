'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/admin/adminFetch';
import { CLEARBLOOM_CATEGORIES, type ClearBloomCategory, type FishSex, type FishSpecies, type Product, type SaleUnit } from '@/types/product';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import DataTable, { type Column } from '@/components/admin/DataTable';
import Drawer from '@/components/admin/Drawer';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { SelectField, TextField } from '@/components/admin/FormFields';

interface FormState {
  title: string;
  category: ClearBloomCategory;
  price: string;
  stock: string;
  fishSex: FishSex | '';
  saleUnit: SaleUnit | '';
  fishSpecies: FishSpecies | '';
  sample: boolean;
  description: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  category: 'Plants',
  price: '',
  stock: '',
  fishSex: '',
  saleUnit: '',
  fishSpecies: '',
  sample: true,
  description: '',
};

export default function ClearBloomProductsClient({ initialProducts }: { initialProducts: Product[] }) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setDrawerOpen(true);
  }

  function openEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      title: product.title,
      category: (product.aquaticCategory ?? product.category) as ClearBloomCategory,
      price: String(product.price),
      stock: String(product.stock),
      fishSex: product.fishSex ?? '',
      saleUnit: product.saleUnit ?? '',
      fishSpecies: product.fishSpecies ?? '',
      sample: Boolean(product.sample),
      description: product.description ?? '',
    });
    setError(null);
    setDrawerOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const payload = {
      title: form.title,
      category: form.category,
      aquaticCategory: form.category,
      grade: 'A',
      price: Number(form.price),
      stock: Number(form.stock),
      store: 'clearbloom',
      fishSex: form.fishSex || undefined,
      saleUnit: form.saleUnit || undefined,
      fishSpecies: form.fishSpecies || undefined,
      liveAnimal: form.category === 'Fish',
      sample: form.sample,
      description: form.description || undefined,
    };

    try {
      const response = await adminFetch(editingId ? `/api/admin/inventory/${editingId}` : '/api/admin/inventory', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? 'Unable to save product.');
        return;
      }
      const saved: Product = await response.json();
      setProducts((prev) => (editingId ? prev.map((product) => (product.id === saved.id ? saved : product)) : [saved, ...prev]));
      setDrawerOpen(false);
      router.refresh();
    } catch {
      setError('Unable to reach the server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const response = await adminFetch(`/api/admin/inventory/${deleteTarget.id}`, { method: 'DELETE' });
    if (response.ok) {
      setProducts((prev) => prev.filter((product) => product.id !== deleteTarget.id));
      router.refresh();
    }
    setDeleteTarget(null);
  }

  const columns: Column<Product>[] = [
    { key: 'title', header: 'Product', sortValue: (product) => product.title },
    { key: 'category', header: 'Category', sortValue: (product) => product.aquaticCategory ?? product.category },
    {
      key: 'sample',
      header: 'Status',
      render: (product) => (product.sample ? 'SAMPLE' : 'Live listing'),
    },
    {
      key: 'price',
      header: 'Price',
      sortValue: (product) => product.price,
      render: (product) => (product.sample || product.price <= 0 ? 'Price pending' : `$${product.price.toLocaleString()}`),
    },
    { key: 'stock', header: 'Stock', sortValue: (product) => product.stock },
  ];

  return (
    <>
      <div className="flex justify-end">
        <button type="button" onClick={openCreate} className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'text-body-sm')}>
          Add ClearBloom product
        </button>
      </div>
      <DataTable
        columns={columns}
        rows={products}
        getRowId={(product) => product.id}
        searchable
        searchPlaceholder="Search ClearBloom products…"
        searchKeys={['title', 'category']}
        emptyMessage="No ClearBloom products yet."
        rowActions={(product) => (
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => openEdit(product)} className={cn(buttonVariants.ghost, accessibility.focusRing, 'px-3 py-1.5 text-caption')}>
              Edit
            </button>
            <button type="button" onClick={() => setDeleteTarget(product)} className={cn(buttonVariants.ghost, accessibility.focusRing, 'px-3 py-1.5 text-caption')}>
              Delete
            </button>
          </div>
        )}
      />
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit ClearBloom product' : 'Add ClearBloom product'}
        footer={
          <>
            <button type="button" onClick={() => setDrawerOpen(false)} className={cn(buttonVariants.ghost, spacing.buttonPadding, 'text-body-sm')}>
              Cancel
            </button>
            <button type="button" onClick={handleSave} disabled={saving} className={cn(buttonVariants.primary, spacing.buttonPadding, 'text-body-sm')}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField id="cb-title" label="Title" value={form.title} onChange={(value) => setForm((current) => ({ ...current, title: value }))} required />
          <SelectField
            id="cb-category"
            label="Category"
            value={form.category}
            onChange={(value) => setForm((current) => ({ ...current, category: value as ClearBloomCategory }))}
            options={CLEARBLOOM_CATEGORIES.map((category) => ({ label: category, value: category }))}
          />
          <TextField id="cb-price" label="Price" type="number" value={form.price} onChange={(value) => setForm((current) => ({ ...current, price: value }))} required />
          <TextField id="cb-stock" label="Stock" type="number" value={form.stock} onChange={(value) => setForm((current) => ({ ...current, stock: value }))} required />
          {form.category === 'Fish' && (
            <>
              <SelectField
                id="cb-species"
                label="Species"
                value={form.fishSpecies}
                onChange={(value) => setForm((current) => ({ ...current, fishSpecies: value as FishSpecies | '' }))}
                options={[
                  { label: 'Unspecified', value: '' },
                  { label: 'Guppy', value: 'guppy' },
                  { label: 'Koi goldfish', value: 'koi-goldfish' },
                  { label: 'Betta', value: 'betta' },
                ]}
              />
              <SelectField
                id="cb-sex"
                label="Sex"
                value={form.fishSex}
                onChange={(value) => setForm((current) => ({ ...current, fishSex: value as FishSex | '' }))}
                options={[
                  { label: 'Unspecified', value: '' },
                  { label: 'Male', value: 'male' },
                  { label: 'Female', value: 'female' },
                ]}
              />
              <SelectField
                id="cb-unit"
                label="Sale unit"
                value={form.saleUnit}
                onChange={(value) => setForm((current) => ({ ...current, saleUnit: value as SaleUnit | '' }))}
                options={[
                  { label: 'Unspecified', value: '' },
                  { label: 'Single', value: 'single' },
                  { label: 'Bundle', value: 'bundle' },
                ]}
              />
            </>
          )}
          <TextField id="cb-description" label="Description" value={form.description} onChange={(value) => setForm((current) => ({ ...current, description: value }))} />
          <label className="flex items-center gap-2 text-body-sm text-neutral-light-gray">
            <input
              type="checkbox"
              checked={form.sample}
              onChange={(event) => setForm((current) => ({ ...current, sample: event.target.checked }))}
            />
            Mark as SAMPLE placeholder
          </label>
          {error && <p className="text-body-sm font-body text-error">{error}</p>}
        </div>
      </Drawer>
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Delete product"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
