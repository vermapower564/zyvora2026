import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

export const UPLOAD_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'uploads');
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export interface ProcessedImageResult {
  ok: boolean;
  filename?: string;
  mimeType?: string;
  format?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  error?: string;
}

/**
 * Validates file extension, MIME header, and binary magic bytes before calling Python Pillow.
 */
export function preValidateImageBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): { valid: boolean; error?: string } {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Image must be 5 MB or smaller.' };
  }

  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: 'Only JPG, JPEG, PNG, and WEBP image extensions are allowed.' };
  }

  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return { valid: false, error: 'Unsupported MIME type. Only JPG, PNG, and WEBP are allowed.' };
  }

  // Binary magic-byte signature verification
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    return { valid: false, error: 'File signature does not match a valid JPG, PNG, or WEBP image.' };
  }

  return { valid: true };
}

function resolvePythonExecutable(): string {
  const winVenv = path.resolve(process.cwd(), '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;

  const unixVenv = path.resolve(process.cwd(), '.venv', 'bin', 'python');
  if (fs.existsSync(unixVenv)) return unixVenv;

  return process.platform === 'win32' ? 'python' : 'python3';
}

/**
 * Pipes validated binary image bytes into Python Pillow (`python/image_processor.py`)
 * for verification, EXIF stripping, resizing, and UUID-named secure disk persistence.
 */
export async function processImageWithPython(buffer: Buffer): Promise<ProcessedImageResult> {
  const pythonBin = resolvePythonExecutable();
  const scriptPath = path.resolve(process.cwd(), 'python', 'image_processor.py');

  if (!fs.existsSync(scriptPath)) {
    return { ok: false, error: 'Python image processor script not found.' };
  }

  return new Promise((resolve) => {
    const child = spawn(pythonBin, [scriptPath, UPLOAD_STORAGE_DIR], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, error: 'Image processing timed out.' });
    }, 15000);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', () => {
      clearTimeout(timer);
      resolve({
        ok: false,
        error: 'Python runtime unavailable in this environment.',
      });
    });

    child.on('close', () => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout.trim()) as ProcessedImageResult;
        resolve(parsed);
      } catch {
        resolve({
          ok: false,
          error: stderr.trim() || 'Python image processor returned invalid output.',
        });
      }
    });

    child.stdin.write(buffer);
    child.stdin.end();
  });
}
