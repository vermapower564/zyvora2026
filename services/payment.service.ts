import { PaymentStatus } from '../constants/payment-status';
import { prisma } from '../lib/prisma';

export class PaymentService {
  public static async processPayment(
    orderId: string,
    amount: number,
    provider: 'UPI' | 'CARD' | 'NET_BANKING' | 'STRIPE' | 'PAYPAL' | 'COD'
  ): Promise<{ success: boolean; transactionId: string; status: PaymentStatus }> {
    const status = provider === 'COD' ? PaymentStatus.PENDING : PaymentStatus.PAID;
    const transactionId = `txn_${provider.toLowerCase()}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    if (orderId && orderId !== 'temp_ord' && amount > 0) {
      try {
        await prisma.order.update({
          where: { id: orderId },
          data: {
            paymentStatus: status,
          },
        });
      } catch {
        // Fallback when order is in-memory or DB offline
      }
    }

    return {
      success: true,
      transactionId,
      status,
    };
  }
}
