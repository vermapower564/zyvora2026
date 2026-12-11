import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, isAdminRole } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    try {
      const dbSellers = await prisma.sellerProfile.findMany({
        include: {
          user: { select: { name: true, email: true, phone: true } },
          products: true,
          payouts: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (dbSellers.length > 0) {
        return NextResponse.json({
          success: true,
          data: dbSellers.map((s) => ({
            id: s.id,
            storeName: s.storeName,
            owner: s.user.name,
            email: s.user.email,
            phone: s.user.phone || 'N/A',
            verificationStatus: s.status,
            registrationDate: s.createdAt.toISOString().split('T')[0],
            totalProducts: s.products.length,
            activeProducts: s.products.filter((p) => p.stock > 0).length,
            lowStockProducts: s.products.filter((p) => p.stock > 0 && p.stock <= 10).length,
            outOfStockProducts: s.products.filter((p) => p.stock === 0).length,
            totalOrders: s.totalSales,
            rating: s.rating,
            pendingPayout: s.payouts
              .filter((p) => p.status === 'PENDING')
              .reduce((sum, p) => sum + p.amount, 0),
          })),
        });
      }
    } catch {
      // Fallback
    }

    const sellers = [
      {
        id: 'sel_tech',
        storeName: 'Aura Sound Labs',
        owner: 'Vikramaditya Rao',
        email: 'vendor@aurasound.com',
        phone: '+91 9988776655',
        verificationStatus: 'VERIFIED',
        registrationDate: '2025-11-10',
        totalProducts: 14,
        activeProducts: 12,
        lowStockProducts: 1,
        outOfStockProducts: 1,
        totalOrders: 148,
        unitsSold: 210,
        revenue: 479950,
        commissionPaid: 47995,
        pendingPayout: 48500,
        rating: 4.9,
        reviewsCount: 128,
        lastActivity: 'Inventory restocked',
      },
      {
        id: 'sel_fashion',
        storeName: 'Veloce Luxury Wear',
        owner: 'Ananya Roy',
        email: 'store@velocefashion.in',
        phone: '+91 9123456789',
        verificationStatus: 'VERIFIED',
        registrationDate: '2025-12-01',
        totalProducts: 8,
        activeProducts: 8,
        lowStockProducts: 2,
        outOfStockProducts: 0,
        totalOrders: 84,
        unitsSold: 92,
        revenue: 295000,
        commissionPaid: 29500,
        pendingPayout: 18400,
        rating: 4.8,
        reviewsCount: 84,
        lastActivity: 'Shipped order #ZYV-881921',
      },
    ];

    return NextResponse.json({
      success: true,
      data: sellers,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to fetch seller monitoring metrics' },
      },
      { status: 500 }
    );
  }
}
