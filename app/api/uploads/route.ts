import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { preValidateImageBuffer, processImageWithPython } from '@/lib/image-upload';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { updateFallbackAvatar } from '@/lib/demo-accounts';
import { ActivityService } from '@/services/activity.service';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export interface UploadedImageRecord {
  id: string;
  userId: string;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  purpose: string;
  createdAt: string;
}

const globalForUploads = globalThis as unknown as {
  zyvoraUploadedImagesFallback: UploadedImageRecord[] | undefined;
};

function getFallbackUploads(): UploadedImageRecord[] {
  if (!globalForUploads.zyvoraUploadedImagesFallback) {
    globalForUploads.zyvoraUploadedImagesFallback = [];
  }
  return globalForUploads.zyvoraUploadedImagesFallback;
}

export async function GET(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!isDatabaseRecentlyOffline()) {
      try {
        const rows = await prisma.uploadedImage.findMany({
          where: { userId: session.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
        });
        return NextResponse.json({
          success: true,
          data: rows.map((r) => ({
            ...r,
            createdAt: r.createdAt.toISOString(),
          })),
        });
      } catch {
        markDatabaseOffline();
      }
    }

    const items = getFallbackUploads().filter((item) => item.userId === session.id);
    return NextResponse.json({ success: true, data: items });
  } catch {
    return NextResponse.json({ error: 'Failed to list uploaded images' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to upload images.' }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rate = await checkRateLimit(`upload:${session.id}:${ip}`, 25, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Upload limit reached. Please try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Expected multipart/form-data with an image file.' },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const purposeRaw = String(formData.get('purpose') || 'product').toLowerCase();
    const purpose = ['avatar', 'product', 'general'].includes(purposeRaw) ? purposeRaw : 'product';

    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ error: 'Image file is required.' }, { status: 400 });
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const preCheck = preValidateImageBuffer(buffer, fileEntry.name, fileEntry.type);
    if (!preCheck.valid) {
      return NextResponse.json({ error: preCheck.error }, { status: 400 });
    }

    const processed = await processImageWithPython(buffer);
    if (!processed.ok || !processed.filename) {
      return NextResponse.json(
        { error: processed.error || 'Image validation failed.' },
        { status: 400 }
      );
    }

    const imageUrl = `/api/uploads/${processed.filename}`;
    let savedRecord: UploadedImageRecord | null = null;

    if (!isDatabaseRecentlyOffline()) {
      try {
        const created = await prisma.$transaction(async (tx) => {
          const img = await tx.uploadedImage.create({
            data: {
              userId: session.id,
              filename: processed.filename!,
              url: imageUrl,
              mimeType: processed.mimeType || 'image/jpeg',
              sizeBytes: processed.sizeBytes || buffer.length,
              width: processed.width || 0,
              height: processed.height || 0,
              purpose,
            },
          });

          if (purpose === 'avatar') {
            await tx.user.update({
              where: { id: session.id },
              data: { avatar: imageUrl },
            });
          }

          return img;
        });

        savedRecord = {
          id: created.id,
          userId: created.userId,
          filename: created.filename,
          url: created.url,
          mimeType: created.mimeType,
          sizeBytes: created.sizeBytes,
          width: created.width,
          height: created.height,
          purpose: created.purpose,
          createdAt: created.createdAt.toISOString(),
        };
      } catch {
        markDatabaseOffline();
      }
    }

    if (!savedRecord) {
      savedRecord = {
        id: `img_${Date.now()}`,
        userId: session.id,
        filename: processed.filename,
        url: imageUrl,
        mimeType: processed.mimeType || 'image/jpeg',
        sizeBytes: processed.sizeBytes || buffer.length,
        width: processed.width || 0,
        height: processed.height || 0,
        purpose,
        createdAt: new Date().toISOString(),
      };
      getFallbackUploads().unshift(savedRecord);
      if (purpose === 'avatar') {
        updateFallbackAvatar(session.id, imageUrl);
      }
    }

    await ActivityService.logActivity({
      actorId: session.id,
      actorName: session.name,
      actorRole: session.role,
      action: 'IMAGE_UPLOADED',
      module: 'MEDIA',
      entityType: 'UploadedImage',
      entityId: savedRecord.id,
      details: `Uploaded ${purpose} image ${savedRecord.filename} (${savedRecord.width}x${savedRecord.height})`,
    });

    return NextResponse.json(
      {
        success: true,
        id: savedRecord.id,
        url: savedRecord.url,
        filename: savedRecord.filename,
        mimeType: savedRecord.mimeType,
        width: savedRecord.width,
        height: savedRecord.height,
        sizeBytes: savedRecord.sizeBytes,
        processor: 'python-pillow',
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Image upload failed' }, { status: 500 });
  }
}
