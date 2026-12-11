import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { code, subtotal = 0 } = (await request.json()) as {
      code?: string;
      subtotal?: number;
    };

    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode) {
      return NextResponse.json({ error: 'Coupon code is required' }, { status: 400 });
    }

    try {
      const dbCoupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });
      if (dbCoupon) {
        if (!dbCoupon.active || dbCoupon.expiryDate <= new Date()) {
          return NextResponse.json({ error: 'This coupon has expired.' }, { status: 400 });
        }
        if (dbCoupon.minSpend && subtotal < dbCoupon.minSpend) {
          return NextResponse.json(
            { error: `Minimum spend of ₹${dbCoupon.minSpend} required for this coupon.` },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          code: dbCoupon.code,
          discountType: dbCoupon.discountType,
          discountValue: dbCoupon.discountValue,
        });
      }
    } catch {
      // Fallback validation when DB is offline
    }

    if (cleanCode === 'ZYVORA10' || cleanCode === 'WELCOME10') {
      return NextResponse.json({
        success: true,
        code: cleanCode,
        discountType: 'PERCENTAGE',
        discountValue: 10,
      });
    }
    if (cleanCode === 'SUPER20') {
      return NextResponse.json({
        success: true,
        code: cleanCode,
        discountType: 'PERCENTAGE',
        discountValue: 20,
      });
    }
    if (cleanCode === 'WELCOMEZYVORA') {
      if (subtotal > 0 && subtotal < 999) {
        return NextResponse.json(
          { error: 'Minimum spend of ₹999 required for WELCOMEZYVORA.' },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        code: cleanCode,
        discountType: 'FIXED',
        discountValue: 200,
      });
    }

    return NextResponse.json({ error: 'Invalid coupon code.' }, { status: 404 });
  } catch {
    return NextResponse.json({ error: 'Failed to validate coupon' }, { status: 500 });
  }
}
