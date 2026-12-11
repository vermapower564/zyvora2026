import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { CustomerService } from '@/services/customer.service';
import { checkoutAddressSchema } from '@/lib/validations';

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const addresses = await CustomerService.getAddresses(session.id);
  return NextResponse.json({ success: true, data: addresses });
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = checkoutAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const created = await CustomerService.addAddress({
      userId: session.id,
      ...parsed.data,
      isDefault: Boolean(body.isDefault),
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to save address' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Address ID required' }, { status: 400 });
  }
  const deleted = await CustomerService.deleteAddress(id, session.id);
  return NextResponse.json({ success: deleted });
}
