'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';
import { KeyRound } from 'lucide-react';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast } = useUIStore();

  const initialToken = searchParams.get('token') || '';
  const [resetToken, setResetToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!resetToken) {
      setError('Reset token missing. Please request an OTP first.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetToken, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update password.');
        return;
      }
      addToast('Password updated! Please sign in.', 'success');
      router.push('/customer/login');
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-6 shadow-2xl">
      <div className="flex flex-col items-center text-center space-y-2">
        <ZyvoraLogo theme="dark" variant="full" />
        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mt-2">
          <KeyRound className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-black text-white">Reset Password</h1>
        <p className="text-xs text-zinc-400">
          Enter your verified reset token and create a new password.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {!initialToken && (
          <Input
            label="Reset Token"
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            placeholder="Paste reset token"
          />
        )}
        <Input
          label="New Password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="••••••••"
        />
        <Input
          label="Confirm Password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="••••••••"
        />
        <Button
          type="submit"
          isLoading={loading}
          size="lg"
          className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
        >
          Update Password
        </Button>
      </form>

      <div className="text-center text-xs text-zinc-400 pt-4 border-t border-zinc-800">
        Need a new code?{' '}
        <Link href="/forgot-password" className="text-amber-400 font-bold hover:underline">
          Request Password Reset OTP
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-zinc-950">
      <Suspense fallback={<div className="text-zinc-400 text-sm">Loading reset form...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
