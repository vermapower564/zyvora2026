'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema } from '@/lib/validations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';
import { Shield } from 'lucide-react';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';

export default function AdminLoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { addToast } = useUIStore();

  const [email, setEmail] = useState('admin@zyvora.com');
  const [password, setPassword] = useState('admin123');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = loginSchema.safeParse({ identifier: email, password });
    if (!result.success) {
      const errMap: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          const key = issue.path[0] === 'identifier' ? 'email' : (issue.path[0] as string);
          errMap[key] = issue.message;
        }
      });
      setErrors(errMap);
      return;
    }
    setErrors({});
    setIsLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        const msg = data.error || 'Invalid administrator credentials.';
        setFormError(msg);
        addToast(msg, 'error');
        return;
      }

      if (data.user && data.token) {
        setUser(data.user, data.token);
        addToast('Super Admin authenticated', 'success');
        router.push('/admin/dashboard');
        router.refresh();
      }
    } catch {
      setFormError('Network error while signing in to Admin portal.');
      addToast('Network error.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-zinc-950">
      <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-6 shadow-2xl">
        <div className="text-center space-y-3 flex flex-col items-center">
          <ZyvoraLogo theme="dark" variant="full" />
          <div className="w-11 h-11 rounded-2xl bg-amber-400 text-zinc-950 flex items-center justify-center font-black shadow-md">
            <Shield className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-black text-white">Super Admin Control</h1>
          <p className="text-xs text-zinc-400">
            System oversight, vendor verification, and commission control
          </p>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Admin Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />

          <Button
            type="submit"
            isLoading={isLoading}
            size="lg"
            className="w-full mt-2 bg-amber-400 text-zinc-950 hover:bg-amber-300 font-bold"
          >
            Sign In to Admin Portal
          </Button>
        </form>
      </div>
    </div>
  );
}
