'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema } from '@/lib/validations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';

export default function CustomerLoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { addToast } = useUIStore();

  const [identifier, setIdentifier] = useState('customer@zyvora.com');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = loginSchema.safeParse({ identifier, password });
    if (!result.success) {
      const errMap: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        if (issue.path[0]) errMap[issue.path[0] as string] = issue.message;
      });
      setErrors(errMap);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        const msg = data.error?.message || data.error || 'Invalid email/mobile or password.';
        setFormError(msg);
        addToast(msg, 'error');
        return;
      }

      const loggedUser = data.user || data.data?.user;
      const token = data.token || data.data?.token;
      if (loggedUser && token) {
        setUser(loggedUser, token);
        addToast('Welcome back to ZYVORA!', 'success');
        router.push('/customer/account');
        router.refresh();
      }
    } catch {
      setFormError('Network error while signing in. Please try again.');
      addToast('Network error while signing in.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-zinc-950">
      <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-6 shadow-2xl">
        <div className="text-center space-y-3 flex flex-col items-center">
          <ZyvoraLogo theme="dark" variant="full" />
          <h1 className="text-2xl font-black text-white pt-2">Sign In to ZYVORA</h1>
          <p className="text-xs text-zinc-400">
            Enter your Email or 10-digit Mobile Number to access your account
          </p>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email (@) or 10-Digit Mobile Number"
            type="text"
            placeholder="e.g. 9876543210 or user@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            error={errors.identifier}
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-9 text-zinc-400 hover:text-white"
              aria-label="Toggle Password Visibility"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs font-semibold text-amber-400 hover:underline">
              Forgot Password?
            </Link>
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            size="lg"
            className="w-full mt-2 bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold"
          >
            Login
          </Button>
        </form>

        <div className="text-center text-xs text-zinc-400 pt-4 border-t border-zinc-800">
          New to ZYVORA India?{' '}
          <Link href="/customer/register" className="font-bold text-amber-400 hover:underline">
            Create an Account &amp; Claim ₹200 Welcome Offer
          </Link>
        </div>
      </div>
    </div>
  );
}
