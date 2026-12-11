import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { ProductService } from '@/services/product.service';
import { getSessionFromRequest, isAdminRole, isSellerOrAdminRole } from '@/lib/auth';
import { createOrderSchema } from '@/lib/validations';
import { OrderStatus } from '@/constants/order-status';
import { PaymentStatus } from '@/constants/payment-status';
import { prisma } from '@/lib/prisma';
import { ActivityService } from '@/services/activity.service';
import { formatCurrency } from '@/lib/utils';

export async function GET(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedSellerId = searchParams.get('sellerId') || undefined;
    const requestedUserId = searchParams.get('userId') || undefined;

    let orders;
    if (isAdminRole(session.role)) {
      if (requestedSellerId) {
        orders = await OrderService.getSellerOrders(requestedSellerId);
      } else {
        orders = await OrderService.getOrders(requestedUserId);
      }
    } else if (isSellerOrAdminRole(session.role)) {
      const targetSellerId = session.sellerId || requestedSellerId || 'sel_tech';
      orders = await OrderService.getSellerOrders(targetSellerId);
    } else {
      // Customers can ONLY fetch their own orders
      orders = await OrderService.getOrders(session.id);
    }

    return NextResponse.json({ success: true, count: orders.length, data: orders });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Please sign in before placing an order.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { items, shippingAddress, paymentMethod, couponCode } = parsed.data;
    const catalogProducts = await ProductService.getProducts();

    const verifiedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const prod = catalogProducts.find((p) => p.id === item.productId);
      if (!prod) {
        return NextResponse.json(
          { error: `Product ${item.productId} no longer exists.` },
          { status: 404 }
        );
      }
      if (prod.stock < item.quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for "${prod.title}". Only ${prod.stock} left.` },
          { status: 409 }
        );
      }
      subtotal += prod.price * item.quantity;
      verifiedItems.push({
        id: `item_${Date.now()}_${prod.id}`,
        productId: prod.id,
        product: prod,
        quantity: item.quantity,
        price: prod.price,
        sellerId: prod.sellerId,
      });
    }

    // Server-side coupon calculation
    let discount = 0;
    if (couponCode) {
      const cleanCode = couponCode.trim().toUpperCase();
      try {
        const dbCoupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });
        if (dbCoupon && dbCoupon.active && dbCoupon.expiryDate > new Date()) {
          if (!dbCoupon.minSpend || subtotal >= dbCoupon.minSpend) {
            discount =
              dbCoupon.discountType === 'PERCENTAGE'
                ? Math.round((subtotal * dbCoupon.discountValue) / 100)
                : dbCoupon.discountValue;
          }
        }
      } catch {
        // Fallback coupon rule matching
        if (cleanCode === 'ZYVORA10' || cleanCode === 'WELCOME10') {
          discount = Math.round(subtotal * 0.1);
        } else if (cleanCode === 'SUPER20') {
          discount = Math.round(subtotal * 0.2);
        } else if (cleanCode === 'WELCOMEZYVORA' && subtotal >= 999) {
          discount = 200;
        }
      }
    }

    const tax = Math.round(subtotal * 0.18);
    const shippingFee = subtotal >= 1499 || subtotal === 0 ? 0 : 99;
    const totalAmount = Math.max(0, subtotal + tax + shippingFee - discount);
    const isCod = paymentMethod.toLowerCase().includes('cash on delivery');

    const newOrder = await OrderService.createOrder({
      userId: session.id,
      customerName: shippingAddress.fullName,
      customerEmail: session.email,
      status: OrderStatus.PROCESSING,
      paymentStatus: isCod ? PaymentStatus.PENDING : PaymentStatus.PAID,
      paymentMethod,
      items: verifiedItems,
      shippingAddress: {
        id: `addr_${Date.now()}`,
        userId: session.id,
        ...shippingAddress,
        isDefault: true,
      },
      subtotal,
      tax,
      shippingFee,
      discount,
      totalAmount,
    });

    await ActivityService.logActivity({
      actorId: session.id,
      actorName: session.name,
      actorRole: session.role,
      action: 'ORDER_PLACED',
      module: 'ORDERS',
      entityType: 'Order',
      entityId: newOrder.id,
      details: `Placed order #${newOrder.orderNumber} for ${formatCurrency(totalAmount)}`,
    });

    return NextResponse.json(
      { success: true, message: 'Order created', data: newOrder },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
  }
}
