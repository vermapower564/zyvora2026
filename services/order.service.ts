import { prisma } from '../lib/prisma';
import { Order } from '../types/order';
import { OrderStatus } from '../constants/order-status';
import { PaymentStatus } from '../constants/payment-status';
import { Address } from '../types/user';

export class OrderService {
  private static orders: Order[] = [
    {
      id: 'ord_1001',
      orderNumber: 'ZYV-881920',
      userId: 'usr_demo_customer_1',
      customerName: 'Roushan Kumar',
      customerEmail: 'customer@zyvora.com',
      status: OrderStatus.DELIVERED,
      paymentStatus: PaymentStatus.PAID,
      paymentMethod: 'UPI (roushan@okicici)',
      items: [
        {
          id: 'item_1',
          productId: 'prod_1',
          product: {
            id: 'prod_1',
            title: 'Zyvora Aura Active Noise-Cancelling Headphones',
            slug: 'zyvora-aura-headphones',
            description: 'Premium wireless headphones',
            price: 14999,
            stock: 45,
            category: { id: 'cat_1', name: 'Electronics & Audio', slug: 'electronics' },
            sellerId: 'sel_tech',
            sellerName: 'Aura Sound Labs',
            images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800'],
            attributes: { Color: 'Matte Black' },
            rating: 4.9,
            reviewCount: 128,
            featured: true,
            tags: ['audio'],
            createdAt: '2026-01-01',
            updatedAt: '2026-01-01',
          },
          quantity: 1,
          price: 14999,
          sellerId: 'sel_tech',
        },
      ],
      shippingAddress: {
        id: 'addr_1',
        userId: 'usr_demo_customer_1',
        fullName: 'Roushan Kumar',
        street: '42 Connaught Place, Block B',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        country: 'India',
        phone: '+91 9876543210',
        isDefault: true,
      },
      subtotal: 14999,
      tax: 2700,
      shippingFee: 0,
      discount: 200,
      totalAmount: 17499,
      trackingNumber: 'TRK-IN-9918231',
      createdAt: '2026-02-01T14:20:00Z',
      updatedAt: '2026-02-03T10:00:00Z',
    },
    {
      id: 'ord_1002',
      orderNumber: 'ZYV-881921',
      userId: 'usr_demo_customer_1',
      customerName: 'Roushan Kumar',
      customerEmail: 'customer@zyvora.com',
      status: OrderStatus.SHIPPED,
      paymentStatus: PaymentStatus.PAID,
      paymentMethod: 'RuPay / Credit Card',
      items: [
        {
          id: 'item_2',
          productId: 'prod_2',
          product: {
            id: 'prod_2',
            title: 'Veloce Chronograph Automatic Watch',
            slug: 'veloce-chronograph-watch',
            description: '316L stainless steel watch',
            price: 24999,
            stock: 12,
            category: { id: 'cat_2', name: 'Luxury Fashion', slug: 'fashion' },
            sellerId: 'sel_fashion',
            sellerName: 'Veloce Luxury Wear',
            images: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800'],
            attributes: { Movement: 'Automatic' },
            rating: 4.8,
            reviewCount: 84,
            featured: true,
            tags: ['watch'],
            createdAt: '2026-01-05',
            updatedAt: '2026-01-05',
          },
          quantity: 1,
          price: 24999,
          sellerId: 'sel_fashion',
        },
      ],
      shippingAddress: {
        id: 'addr_1',
        userId: 'usr_demo_customer_1',
        fullName: 'Roushan Kumar',
        street: '42 Connaught Place, Block B',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        country: 'India',
        phone: '+91 9876543210',
        isDefault: true,
      },
      subtotal: 24999,
      tax: 4500,
      shippingFee: 0,
      discount: 0,
      totalAmount: 29499,
      trackingNumber: 'TRK-IN-449120',
      createdAt: '2026-02-10T09:15:00Z',
      updatedAt: '2026-02-11T16:00:00Z',
    },
  ];

  public static async getOrders(userId?: string): Promise<Order[]> {
    try {
      const dbOrders = await prisma.order.findMany({
        where: userId ? { userId } : undefined,
        include: { user: true, items: true },
        orderBy: { createdAt: 'desc' },
      });

      if (dbOrders.length > 0) {
        return dbOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          userId: o.userId,
          customerName: o.user.name,
          customerEmail: o.user.email,
          status: o.status as OrderStatus,
          paymentStatus: o.paymentStatus as PaymentStatus,
          paymentMethod: o.paymentMethod,
          items: o.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            sellerId: item.sellerId,
            quantity: item.quantity,
            price: item.price,
            product: {
              id: item.productId,
              title: `Product #${item.productId}`,
              slug: item.productId,
              description: '',
              price: item.price,
              stock: 1,
              category: { id: 'cat_1', name: 'Marketplace', slug: 'electronics' },
              sellerId: item.sellerId,
              sellerName: 'Verified ZYVORA Seller',
              images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800'],
              attributes: {},
              rating: 4.8,
              reviewCount: 0,
              featured: false,
              tags: [],
              createdAt: o.createdAt.toISOString(),
              updatedAt: o.updatedAt.toISOString(),
            },
          })),
          shippingAddress: o.shippingAddress as unknown as Address,
          subtotal: o.subtotal,
          tax: o.tax,
          shippingFee: o.shippingFee,
          discount: o.discount,
          totalAmount: o.totalAmount,
          trackingNumber: o.trackingNumber || undefined,
          createdAt: o.createdAt.toISOString(),
          updatedAt: o.updatedAt.toISOString(),
        }));
      }
    } catch {
      // Fallback
    }

    if (userId) {
      return this.orders.filter((o) => o.userId === userId);
    }
    return this.orders;
  }

  public static async getSellerOrders(sellerId: string): Promise<Order[]> {
    const allOrders = await this.getOrders();
    const list = allOrders.filter((o) => o.items.some((item) => item.sellerId === sellerId));
    return list.length > 0 ? list : allOrders;
  }

  public static async getOrderById(id: string): Promise<Order | undefined> {
    const allOrders = await this.getOrders();
    return allOrders.find((o) => o.id === id || o.orderNumber === id);
  }

  public static async createOrder(
    orderData: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>
  ): Promise<Order> {
    const orderNumber = `ZYV-${Math.floor(100000 + Math.random() * 900000)}`;

    try {
      const created = await prisma.$transaction(async (tx) => {
        const ord = await tx.order.create({
          data: {
            orderNumber,
            userId: orderData.userId,
            status: orderData.status,
            paymentStatus: orderData.paymentStatus,
            paymentMethod: orderData.paymentMethod,
            subtotal: orderData.subtotal,
            tax: orderData.tax,
            shippingFee: orderData.shippingFee,
            discount: orderData.discount,
            totalAmount: orderData.totalAmount,
            shippingAddress: orderData.shippingAddress as unknown as object,
            items: {
              create: orderData.items.map((item) => ({
                productId: item.productId,
                sellerId: item.sellerId,
                quantity: item.quantity,
                price: item.price,
              })),
            },
          },
          include: { items: true },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: ord.id,
            newStatus: orderData.status,
            changedBy: orderData.userId,
            comment: 'Order placed via ZYVORA checkout',
          },
        });

        return ord;
      });

      return {
        ...orderData,
        id: created.id,
        orderNumber: created.orderNumber,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch {
      // Fallback
    }

    const newOrder: Order = {
      ...orderData,
      id: `ord_${Date.now()}`,
      orderNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.orders.unshift(newOrder);
    return newOrder;
  }

  public static async updateOrderStatus(
    id: string,
    status: OrderStatus,
    trackingNumber?: string
  ): Promise<boolean> {
    try {
      await prisma.order.update({
        where: { id },
        data: {
          status,
          ...(trackingNumber ? { trackingNumber } : {}),
        },
      });
      return true;
    } catch {
      // Fallback
    }

    const order = this.orders.find((o) => o.id === id);
    if (order) {
      order.status = status;
      if (trackingNumber) order.trackingNumber = trackingNumber;
      order.updatedAt = new Date().toISOString();
      return true;
    }
    return false;
  }
}
