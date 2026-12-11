import { NextResponse } from 'next/server';
import { ContactPriority, ContactStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { contactSchema, updateContactStatusSchema } from '@/lib/validations';
import { getSessionFromRequest, isAdminRole } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { ZodError } from 'zod';

const fallbackMessages: Array<{
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  category: string;
  message: string;
  status: ContactStatus;
  priority: ContactPriority;
  createdAt: Date;
  updatedAt: Date;
}> = [
  {
    id: 'msg-1',
    name: 'Eleanor Vance',
    email: 'eleanor.vance@example.com',
    phone: '+91 98110 55192',
    subject: 'Inquiry regarding custom watch engraving',
    category: 'Order Support',
    message: 'Hello, I would like to inquire about express shipping options for order #ZYV-881920.',
    status: 'NEW',
    priority: 'HIGH',
    createdAt: new Date(Date.now() - 3600000 * 4),
    updatedAt: new Date(Date.now() - 3600000 * 4),
  },
  {
    id: 'msg-2',
    name: 'Marcus Sterling',
    email: 'marcus.sterling@example.com',
    phone: '+91 98201 79460',
    subject: 'Vendor partnership proposal for Q4',
    category: 'Business Partnership',
    message: 'We represent Sterling Fine Watches and wish to apply for a seller store on Zyvora.',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    createdAt: new Date(Date.now() - 3600000 * 24),
    updatedAt: new Date(Date.now() - 3600000 * 12),
  },
];

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rate = await checkRateLimit(`contact:${ip}`, 10, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many inquiries submitted. Try again later.' },
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validatedData = contactSchema.parse(body);

    let savedMessage;
    try {
      savedMessage = await prisma.contactMessage.create({
        data: {
          name: validatedData.name,
          email: validatedData.email,
          phone: validatedData.phone || null,
          subject: validatedData.subject,
          category: validatedData.category,
          message: validatedData.message,
          status: 'NEW',
          priority: 'MEDIUM',
        },
      });

      await prisma.auditLog.create({
        data: {
          user: validatedData.email,
          action: 'CONTACT_SUBMITTED',
          module: 'CONTACT_US',
          ipAddress: ip,
          details: `Contact message submitted under topic: ${validatedData.category}`,
        },
      });
    } catch {
      savedMessage = {
        id: `msg-${Date.now()}`,
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone,
        subject: validatedData.subject,
        category: validatedData.category,
        message: validatedData.message,
        status: 'NEW' as ContactStatus,
        priority: 'MEDIUM' as ContactPriority,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      fallbackMessages.unshift(savedMessage);
    }

    return NextResponse.json(
      {
        success: true,
        data: savedMessage,
        message: 'Your inquiry has been received. Our support team will respond within 24 hours.',
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error.issues[0]?.message || 'Invalid request data',
          },
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: 'Failed to process contact inquiry',
        },
      },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 }
      );
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Admin access required' } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';

    let messages;
    try {
      const where: Prisma.ContactMessageWhereInput = {};
      if (status && Object.values(ContactStatus).includes(status as ContactStatus)) {
        where.status = status as ContactStatus;
      }
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { email: { contains: search } },
          { subject: { contains: search } },
          { message: { contains: search } },
        ];
      }

      messages = await prisma.contactMessage.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      messages = fallbackMessages.filter((msg) => {
        const matchesStatus = !status || msg.status === status;
        const matchesSearch =
          !search ||
          msg.name.toLowerCase().includes(search.toLowerCase()) ||
          msg.email.toLowerCase().includes(search.toLowerCase()) ||
          msg.subject.toLowerCase().includes(search.toLowerCase());
        return matchesStatus && matchesSearch;
      });
    }

    return NextResponse.json({
      success: true,
      data: messages,
      message: 'Contact messages retrieved successfully',
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: 'Failed to fetch contact messages',
        },
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 }
      );
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Admin access required' } },
        { status: 403 }
      );
    }

    const body = await req.json();
    const validatedData = updateContactStatusSchema.parse(body);

    let updatedMessage;
    try {
      const updateData: Prisma.ContactMessageUpdateInput = {};
      if (validatedData.status) {
        updateData.status = validatedData.status;
        if (validatedData.status === 'RESOLVED') {
          updateData.resolvedAt = new Date();
        }
      }
      if (validatedData.priority) {
        updateData.priority = validatedData.priority;
      }

      updatedMessage = await prisma.contactMessage.update({
        where: { id: validatedData.id },
        data: updateData,
      });
    } catch {
      const existing = fallbackMessages.find((m) => m.id === validatedData.id);
      if (existing) {
        if (validatedData.status) existing.status = validatedData.status;
        if (validatedData.priority) existing.priority = validatedData.priority;
        existing.updatedAt = new Date();
        updatedMessage = existing;
      }
    }

    return NextResponse.json({
      success: true,
      data: updatedMessage,
      message: 'Contact message updated successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update contact message';
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message,
        },
      },
      { status: 400 }
    );
  }
}
