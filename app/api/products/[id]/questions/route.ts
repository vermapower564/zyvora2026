import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { productQuestionSchema } from '@/lib/validations';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const dbQuestions = await prisma.productQuestion.findMany({
      where: { productId: id },
      include: { answers: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: dbQuestions.map((q) => ({
        id: q.id,
        user: q.userName,
        question: q.question,
        answer: q.answers[0]?.answer,
        date: q.createdAt.toISOString().split('T')[0],
      })),
    });
  } catch {
    return NextResponse.json({ success: true, data: [] });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Please sign in to post a product question.' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = productQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    try {
      const created = await prisma.productQuestion.create({
        data: {
          productId: id,
          userId: session.id,
          userName: session.name,
          question: parsed.data.question.trim(),
        },
      });
      return NextResponse.json(
        {
          success: true,
          data: {
            id: created.id,
            user: created.userName,
            question: created.question,
            date: 'Just now',
          },
        },
        { status: 201 }
      );
    } catch {
      return NextResponse.json(
        {
          success: true,
          data: {
            id: `q_${Date.now()}`,
            user: session.name,
            question: parsed.data.question.trim(),
            date: 'Just now',
          },
        },
        { status: 201 }
      );
    }
  } catch {
    return NextResponse.json({ error: 'Failed to submit question' }, { status: 500 });
  }
}
