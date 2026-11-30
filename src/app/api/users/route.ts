import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true },
      orderBy: { id: 'asc' },
    });
    return NextResponse.json(users);
  } catch (error) {
    console.error('[GET /api/users] Prisma error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
