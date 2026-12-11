'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, Mail, CheckCircle2, ArrowLeft } from 'lucide-react';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore } from '@/store/ui-store';
import { forgotPasswordSchema } from '@/lib/validations';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { addToast } = useUIStore();

  const [step, setStep] = useState<'IDENTIFY' | 'OTP' | 'RESET' | 'DONE'>('IDENTIFY');
  const [identifier, setIdentifier] = useState('');
  const [maskedDest, setMaskedDest] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [smtpNotice, setSmtpNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ identifier });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to send verification code.');
        return;
      }
      setMaskedDest(data.maskedDestination || identifier);
      if (data.smtpConfigured === false) {
        setSmtpNotice(
          'SMTP email delivery is waiting for SMTP_HOST / SMTP_USER / SMTP_PASSWORD configuration in environment variables.'
        );
      } else {
        setSmtpNotice(null);
      }
      setCooldown(60);
      setStep('OTP');
      addToast('If an account exists, a verification code has been sent.', 'success');
    } catch {
      setError('Network error while requesting verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const updated = [...otpDigits];
    updated[index] = clean;
    setOtpDigits(updated);

    if (clean && index < 5) {
      const nextEl = document.getElementById(`otp-box-${index + 1}`);
      nextEl?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtpDigits(pasted.split(''));
      e.preventDefault();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code,
          purpose: 'PASSWORD_RESET',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.resetToken) {
        setError(data.error || 'Invalid or expired verification code.');
        return;
      }
      setResetToken(data.resetToken);
      setStep('RESET');
      addToast('Verification confirmed. Set your new password.', 'success');
    } catch {
      setError('Unable to verify code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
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
        setError(data.error || 'Password reset failed.');
        return;
      }
      setStep('DONE');
      addToast('Password updated successfully!', 'success');
    } catch {
      setError('Network error while resetting password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-zinc-950">
      <div className="w-full max-w-md p-8 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-6 shadow-2xl">
        <div className="flex flex-col items-center text-center space-y-2">
          <ZyvoraLogo theme="dark" variant="full" />
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mt-2">
            {step === 'OTP' ? <Mail className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
          </div>
          <h1 className="text-2xl font-black text-white">
            {step === 'IDENTIFY' && 'Forgot your password?'}
            {step === 'OTP' && 'Verify 6-digit OTP'}
            {step === 'RESET' && 'Create new password'}
            {step === 'DONE' && 'Password updated'}
          </h1>
          <p className="text-xs text-zinc-400">
            {step === 'IDENTIFY' &&
              'Enter your registered email or Indian mobile number to receive a recovery code.'}
            {step === 'OTP' && `Enter the 6-digit code sent to ${maskedDest}`}
            {step === 'RESET' && 'Choose a strong password with letters and numbers (8+ characters).'}
            {step === 'DONE' && 'Your ZYVORA account password has been updated securely.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-medium">
            {error}
          </div>
        )}

        {smtpNotice && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            {smtpNotice}
          </div>
        )}

        {step === 'IDENTIFY' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="Email or Mobile Number"
              placeholder="e.g. customer@zyvora.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
            <Button
              type="submit"
              isLoading={loading}
              size="lg"
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
            >
              Send Verification Code
            </Button>
          </form>
        )}

        {step === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  id={`otp-box-${idx}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onPaste={handleOtpPaste}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  className="w-12 h-14 text-center text-xl font-black rounded-2xl bg-zinc-950 border border-zinc-700 text-amber-400 focus:outline-none focus:border-amber-400"
                />
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Code expires in 5 minutes</span>
              {cooldown > 0 ? (
                <span className="font-mono text-amber-400">
                  Resend in 00:{cooldown.toString().padStart(2, '0')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRequestOtp()}
                  className="font-bold text-amber-400 hover:underline"
                >
                  Resend OTP
                </button>
              )}
            </div>

            <Button
              type="submit"
              isLoading={loading}
              size="lg"
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
            >
              Verify Code
            </Button>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <Input
              label="New Password"
              type="password"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm Password"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button
              type="submit"
              isLoading={loading}
              size="lg"
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
            >
              Reset Password
            </Button>
          </form>
        )}

        {step === 'DONE' && (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
            <Button
              onClick={() => router.push('/customer/login')}
              size="lg"
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold"
            >
              Proceed to Login
            </Button>
          </div>
        )}

        <div className="pt-4 border-t border-zinc-800 text-center">
          <Link
            href="/customer/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-amber-400"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
