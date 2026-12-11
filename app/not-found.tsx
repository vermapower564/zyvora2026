import React from 'react';
import Link from 'next/link';
import { ZyvoraLogo } from '@/components/branding/zyvora-logo';

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center px-4 py-16 text-center space-y-6 bg-zinc-950">
      <ZyvoraLogo theme="dark" variant="full" />
      <div className="space-y-2 max-w-md">
        <span className="text-xs font-black uppercase tracking-widest text-amber-400">Error 404</span>
        <h1 className="text-3xl font-black text-white">Page Not Found</h1>
        <p className="text-sm text-zinc-400">
          The page or product you are looking for may have moved or is temporarily unavailable.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="px-6 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm hover:bg-amber-300 transition-colors"
        >
          Back to Home
        </Link>
        <Link
          href="/products"
          className="px-6 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white font-bold text-sm hover:bg-zinc-800 transition-colors"
        >
          Browse Catalog
        </Link>
      </div>
    </div>
  );
}
