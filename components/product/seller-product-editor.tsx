'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Product } from '@/types/product';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ImageUploader } from '@/components/ui/image-uploader';
import { useUIStore } from '@/store/ui-store';

export function SellerProductEditor({ product }: { product: Product }) {
  const router = useRouter();
  const { addToast } = useUIStore();

  const [title, setTitle] = useState(product.title);
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));
  const [description, setDescription] = useState(product.description);
  const [imageUrl, setImageUrl] = useState(product.images[0] || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          price: parseFloat(price),
          stock: parseInt(stock, 10),
          description,
          images: imageUrl ? [imageUrl] : product.images,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast(data.error || 'Failed to update product.', 'error');
        return;
      }
      addToast('Product changes saved!', 'success');
      router.push('/seller/products');
      router.refresh();
    } catch {
      addToast('Network error while saving product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4 max-w-2xl">
      <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Price (₹)"
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <Input
          label="Stock Count"
          type="number"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Description
        </label>
        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl text-sm border bg-zinc-950 border-zinc-700 text-white"
        />
      </div>
      <ImageUploader
        label="Product Picture"
        purpose="product"
        currentUrl={imageUrl}
        onUploaded={(url) => setImageUrl(url)}
        compact
      />
      <Button type="submit" isLoading={saving} className="w-full bg-amber-400 text-zinc-950 font-bold">
        Save Changes
      </Button>
    </form>
  );
}
