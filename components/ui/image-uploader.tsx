'use client';

import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useUIStore } from '@/store/ui-store';

export interface UploadedImageMeta {
  id: string;
  url: string;
  filename: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface ImageUploaderProps {
  label?: string;
  purpose?: 'product' | 'avatar' | 'general';
  currentUrl?: string;
  onUploaded: (url: string, meta?: UploadedImageMeta) => void;
  compact?: boolean;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label = 'Upload Image (JPG, PNG, WEBP)',
  purpose = 'product',
  currentUrl,
  onUploaded,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { addToast } = useUIStore();

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<UploadedImageMeta | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      const msg = 'Only JPG, JPEG, PNG, and WEBP images are allowed.';
      setError(msg);
      addToast(msg, 'error');
      return;
    }

    if (file.size > MAX_BYTES) {
      const msg = 'Image exceeds 5 MB limit.';
      setError(msg);
      addToast(msg, 'error');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', purpose);

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.error || 'Image upload failed.';
        setError(msg);
        addToast(msg, 'error');
        return;
      }

      const meta: UploadedImageMeta = {
        id: data.id,
        url: data.url,
        filename: data.filename,
        width: data.width,
        height: data.height,
        sizeBytes: data.sizeBytes,
      };
      setLastMeta(meta);
      onUploaded(data.url, meta);
      addToast('Image validated & saved securely!', 'success');
    } catch {
      const msg = 'Network error while uploading image.';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
        className="hidden"
      />

      <div
        onClick={() => !uploading && inputRef.current?.click()}
        className={`rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/80 hover:border-amber-400/70 transition-colors cursor-pointer flex items-center gap-4 ${
          compact ? 'p-3' : 'p-4'
        }`}
      >
        {currentUrl ? (
          <img
            src={currentUrl}
            alt="Uploaded preview"
            className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} rounded-xl object-cover border border-zinc-800 shrink-0`}
          />
        ) : (
          <div
            className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 shrink-0`}
          >
            <ImageIcon className="w-6 h-6" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Validating &amp; optimizing image...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 text-amber-400" />
                <span>Click to upload picture (JPG, JPEG, PNG, WEBP)</span>
              </>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Max 5 MB • Processed securely with Python Pillow &amp; saved with UUID filename
          </p>
          {lastMeta && (
            <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3 h-3" />
              Saved {lastMeta.width}×{lastMeta.height}px ({Math.round(lastMeta.sizeBytes / 1024)} KB)
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-rose-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
