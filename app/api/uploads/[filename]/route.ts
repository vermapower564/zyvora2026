import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { UPLOAD_STORAGE_DIR } from '@/lib/image-upload';

const SAFE_FILENAME_REGEX = /^zyv_[a-f0-9]{32}\.(jpg|png|webp)$/i;

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    if (!filename || !SAFE_FILENAME_REGEX.test(filename)) {
      return NextResponse.json({ error: 'Invalid image filename' }, { status: 400 });
    }

    const targetPath = path.resolve(UPLOAD_STORAGE_DIR, filename);
    if (!targetPath.startsWith(UPLOAD_STORAGE_DIR + path.sep)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const fileBuffer = await fs.readFile(targetPath);
    const ext = path.extname(filename).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || 'application/octet-stream';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(fileBuffer.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  }
}
