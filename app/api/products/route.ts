import { NextResponse } from 'next/server';
import { ProductService } from '@/services/product.service';
import { productSchema } from '@/lib/validations';
import { getSessionFromRequest, isAdminRole, isSellerOrAdminRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ActivityService } from '@/services/activity.service';
import { slugify } from '@/lib/utils';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categorySlug = searchParams.get('category') || undefined;
    const searchQuery = searchParams.get('q') || undefined;
    const featuredOnly = searchParams.get('featured') === 'true';
    const sellerId = searchParams.get('sellerId') || undefined;

    const products = await ProductService.getProducts({
      categorySlug,
      searchQuery,
      featuredOnly,
      sellerId,
    });

    return NextResponse.json({ success: true, count: products.length, data: products });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isSellerOrAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden: Only verified sellers or admins can publish products' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = productSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    let resolvedSellerId = session.sellerId || 'sel_tech';
    let resolvedSellerName = session.name || 'Verified ZYVORA Seller';

    try {
      const sellerProfile = await prisma.sellerProfile.findFirst({
        where: isAdminRole(session.role)
          ? undefined
          : { OR: [{ userId: session.id }, { id: resolvedSellerId }] },
      });
      if (sellerProfile) {
        resolvedSellerId = sellerProfile.id;
        resolvedSellerName = sellerProfile.storeName;
      }
    } catch {
      // Fallback
    }

    const categories = await ProductService.getCategories();
    const cat = categories.find((c) => c.id === parsed.data.categoryId) || categories[0];

    const created = await ProductService.addProduct({
      ...parsed.data,
      slug: slugify(parsed.data.title),
      category: cat,
      sellerId: resolvedSellerId,
      sellerName: resolvedSellerName,
      attributes: {},
      featured: true,
      tags: ['new-arrival'],
    });

    await ActivityService.logActivity({
      actorId: session.id,
      actorName: resolvedSellerName,
      actorRole: session.role,
      action: 'PRODUCT_CREATED',
      module: 'CATALOG',
      entityType: 'Product',
      entityId: created.id,
      details: `Published product "${created.title}" at ₹${created.price}`,
    });

    return NextResponse.json(
      { success: true, message: 'Product created', data: created },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}
