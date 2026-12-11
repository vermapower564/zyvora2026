import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PaymentService } from '@/services/payment.service';
import { getSessionFromRequest } from '@/lib/auth';

const paymentRequestSchema = z.object({
  orderId: z.string().min(1),
  amount: z.number().positive(),
  provider: z.enum(['UPI', 'CARD', 'NET_BANKING', 'STRIPE', 'PAYPAL', 'COD']).default('UPI'),
});

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = paymentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const result = await PaymentService.processPayment(
      parsed.data.orderId,
      parsed.data.amount,
      parsed.data.provider
    );

    return NextResponse.json({
      success: result.success,
      transactionId: result.transactionId,
      status: result.status,
    });
  } catch {
    return NextResponse.json({ error: 'Payment processing error' }, { status: 500 });
  }
}
