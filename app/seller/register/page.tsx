'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { registerSellerSchema } from '@/lib/validations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';
import { Store } from 'lucide-react';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';

export default function SellerRegisterPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { addToast } = useUIStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [description, setDescription] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload = {
      name,
      email,
      password,
      storeName,
      description,
      bankAccount: { accountHolder, bankName, accountNumber, routingNumber },
    };

    const result = registerSellerSchema.safeParse(payload);
    if (!result.success) {
      const errMap: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        const key = issue.path.join('.');
        if (key) errMap[key] = issue.message;
      });
      setErrors(errMap);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const res = await fetch('/api/seller/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        const msg = data.error || 'Vendor registration failed.';
        setFormError(msg);
        addToast(msg, 'error');
        return;
      }

      if (data.user && data.token) {
        setUser(data.user, data.token);
        addToast(`Store ${storeName} registered!`, 'success');
        router.push('/seller/dashboard');
        router.refresh();
      }
    } catch {
      setFormError('Network error while onboarding vendor store.');
      addToast('Network error.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-6 shadow-2xl">
        <div className="text-center space-y-3 flex flex-col items-center">
          <ZyvoraLogo theme="dark" variant="full" />
          <div className="w-11 h-11 rounded-2xl bg-amber-400 text-zinc-950 flex items-center justify-center font-black">
            <Store className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-black text-white">Register Vendor Store</h1>
          <p className="text-xs text-zinc-400">
            Join Zyvora India multi-vendor platform and start selling nationwide
          </p>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2">
              1. Business Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Owner Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
              <Input
                label="Business Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
              <Input
                label="Store Name"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                error={errors.storeName}
              />
              <Input
                label="Password (min 8 chars)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Store Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  error={errors.description}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-800 pb-2">
              2. Bank Account Details (For Payouts)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Account Holder Name"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                error={errors['bankAccount.accountHolder']}
              />
              <Input
                label="Bank Name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                error={errors['bankAccount.bankName']}
              />
              <Input
                label="Account Number"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                error={errors['bankAccount.accountNumber']}
              />
              <Input
                label="IFSC / Routing Code"
                value={routingNumber}
                onChange={(e) => setRoutingNumber(e.target.value)}
                error={errors['bankAccount.routingNumber']}
              />
            </div>
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            size="lg"
            className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
          >
            Complete Vendor Registration
          </Button>
        </form>

        <div className="text-center text-xs text-zinc-400 pt-4 border-t border-zinc-800">
          Already registered?{' '}
          <Link href="/seller/login" className="font-bold text-amber-400 hover:underline">
            Sign In to Seller Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
