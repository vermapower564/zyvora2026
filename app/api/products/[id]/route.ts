import { NextResponse } from 'next/server';
import { ProductService } from '@/services/product.service';
import { productUpdateSchema } from '@/lib/validations';
import { getSessionFromRequest, isAdminRole, isSellerOrAdminRole } from '@/lib/auth';
import { ActivityService } from '@/services/activity.service';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const product = await ProductService.getProductBySlug(resolvedParams.id);

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: product });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isSellerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const resolvedParams = await params;
    const existing = await ProductService.getProductBySlug(resolvedParams.id);
    if (!existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Sellers can only modify their own products unless user is Admin
    if (
      !isAdminRole(session.role) &&
      session.sellerId &&
      existing.sellerId !== session.sellerId
    ) {
      return NextResponse.json(
        { error: 'Forbidden: You cannot modify another seller product' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = productUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const updated = await ProductService.updateProduct(existing.id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: 'Product update failed' }, { status: 404 });
    }

    if (parsed.data.price !== undefined && parsed.data.price !== existing.price) {
      await ActivityService.logPriceChange({
        productId: existing.id,
        productTitle: existing.title,
        previousPrice: existing.price,
        newPrice: parsed.data.price,
        changedBy: session.id,
      });
    }

    if (parsed.data.stock !== undefined && parsed.data.stock !== existing.stock) {
      await ActivityService.logInventoryEvent({
        productId: existing.id,
        productTitle: existing.title,
        sellerId: existing.sellerId,
        action: 'MANUAL_ADJUSTMENT',
        quantity: Math.abs(parsed.data.stock - existing.stock),
        previousStock: existing.stock,
        newStock: parsed.data.stock,
        actorId: session.id,
        reason: 'Updated via seller portal',
      });
    }

    return NextResponse.json({ success: true, message: 'Product updated', data: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isSellerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const resolvedParams = await params;
    const existing = await ProductService.getProductBySlug(resolvedParams.id);
    if (!existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (
      !isAdminRole(session.role) &&
      session.sellerId &&
      existing.sellerId !== session.sellerId
    ) {
      return NextResponse.json(
        { error: 'Forbidden: You cannot delete another seller product' },
        { status: 403 }
      );
    }

    const success = await ProductService.deleteProduct(existing.id);
    if (!success) {
      return NextResponse.json({ error: 'Failed to delete product' }, { status: 400 });
    }

    await ActivityService.logActivity({
      actorId: session.id,
      actorName: session.name,
      actorRole: session.role,
      action: 'PRODUCT_DELETED',
      module: 'CATALOG',
      entityType: 'Product',
      entityId: existing.id,
      details: `Removed product "${existing.title}"`,
    });

    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
