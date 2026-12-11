import { NextResponse } from 'next/server';
import { getSessionFromRequest, isSellerOrAdminRole } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !isSellerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const mockImageUrls = [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800',
      'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800',
    ];

    const randomUrl = mockImageUrls[Math.floor(Math.random() * mockImageUrls.length)];

    return NextResponse.json({
      success: true,
      url: randomUrl,
      publicId: `cloud_img_${Date.now()}`,
    });
  } catch {
    return NextResponse.json({ error: 'Image upload failed' }, { status: 500 });
  }
}
