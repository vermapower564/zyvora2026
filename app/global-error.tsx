'use client';

import React from 'react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-zinc-900 border border-zinc-800 text-center space-y-4">
          <div className="text-2xl font-black tracking-widest text-white">
            Z<span className="text-amber-400">Y</span>VORA
          </div>
          <h2 className="text-xl font-bold text-white">Application Recovery</h2>
          <p className="text-xs text-zinc-400">
            An unexpected error occurred. Click retry below to restore your session safely.
          </p>
          <button
            onClick={() => reset()}
            className="px-6 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm hover:bg-amber-300"
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}
