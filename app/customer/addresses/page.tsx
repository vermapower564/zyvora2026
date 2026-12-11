'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useUIStore } from '@/store/ui-store';
import { Address } from '@/types/user';

export default function AddressesPage() {
  const { addToast } = useUIStore();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    isDefault: false,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/customer/addresses', { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success) {
          setAddresses(data.data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/customer/addresses', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        addToast(data.error || 'Could not save address.', 'error');
        return;
      }
      setAddresses((prev) =>
        form.isDefault
          ? [data.data, ...prev.map((a) => ({ ...a, isDefault: false }))]
          : [...prev, data.data]
      );
      setIsAddOpen(false);
      setForm({
        fullName: '',
        phone: '',
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'India',
        isDefault: false,
      });
      addToast('Address saved to book!', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/customer/addresses?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      addToast('Address removed.', 'info');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-white">Address Book</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Manage Indian delivery locations for one-click checkout.
          </p>
        </div>
        <Button onClick={() => setIsAddOpen(true)} className="gap-2 bg-amber-400 text-zinc-950 font-bold hover:bg-amber-300">
          <Plus className="w-4 h-4" /> Add Address
        </Button>
      </div>

      {loading ? (
        <div className="text-sm text-zinc-400">Loading saved addresses...</div>
      ) : addresses.length === 0 ? (
        <div className="p-12 rounded-3xl bg-zinc-900 border border-zinc-800 text-center text-sm text-zinc-400">
          No saved delivery addresses yet. Add your primary Indian shipping address.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {addresses.map((addr) => (
            <div key={addr.id} className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4 relative">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-amber-400">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">{addr.fullName}</h3>
                    <span className="text-xs text-zinc-400">{addr.phone}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {addr.isDefault && (
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Default
                    </span>
                  )}
                  <button
                    onClick={() => handleDelete(addr.id)}
                    className="p-2 text-zinc-500 hover:text-rose-400"
                    title="Delete Address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-sm text-zinc-300 space-y-0.5 pt-2 border-t border-zinc-800">
                <p>{addr.street}</p>
                <p>
                  {addr.city}, {addr.state} {addr.postalCode}
                </p>
                <p className="text-zinc-500 text-xs font-semibold uppercase">{addr.country}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add Delivery Address">
        <form onSubmit={handleCreate} className="space-y-4 pt-2">
          <Input
            label="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            required
          />
          <Input
            label="Mobile Number (+91)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="9876543210"
            required
          />
          <Input
            label="Street / Flat / Building"
            value={form.street}
            onChange={(e) => setForm({ ...form, street: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              required
            />
            <Input
              label="State"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              required
            />
          </div>
          <Input
            label="6-Digit PIN Code"
            value={form.postalCode}
            onChange={(e) => setForm({ ...form, postalCode: e.target.value.replace(/\D/g, '') })}
            maxLength={6}
            required
          />
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            Set as default shipping address
          </label>
          <Button type="submit" isLoading={saving} className="w-full bg-amber-400 text-zinc-950 font-bold">
            Save Address
          </Button>
        </form>
      </Modal>
    </div>
  );
}
