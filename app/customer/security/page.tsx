'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, KeyRound, Mail, Phone, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';

export default function CustomerSecurityPage() {
  const { user } = useAuth();
  const { addToast } = useUIStore();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update password.');
        return;
      }
      addToast('Password changed successfully!', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setError('Network error while updating password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-zinc-100">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-amber-400" /> Account Security
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Review contact verification status and update your password securely.
          </p>
        </div>
        <Link
          href="/customer/account"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Account
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-400">
            <Mail className="w-4 h-4 text-amber-400" /> Primary Email
          </div>
          <div className="text-sm font-bold text-white">{user?.email || 'Not signed in'}</div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            Protected by ZYVORA Auth
          </span>
        </div>

        <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-400">
            <Phone className="w-4 h-4 text-amber-400" /> Mobile (+91 India)
          </div>
          <div className="text-sm font-bold text-white">{user?.phone || 'Not linked'}</div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            OTP Recovery Ready
          </span>
        </div>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-5 max-w-xl"
      >
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-amber-400" /> Change Password
        </h2>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
            {error}
          </div>
        )}

        <Input
          label="Current Password"
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          label="New Password (8+ chars, letters & numbers)"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Input
          label="Confirm New Password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <Button
          type="submit"
          isLoading={loading}
          className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
        >
          Update Password
        </Button>
      </form>
    </div>
  );
}
