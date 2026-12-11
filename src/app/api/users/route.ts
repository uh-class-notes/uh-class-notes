import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const rows = await prisma.$queryRaw<
      { id: number; email: string; voteCount: bigint }[]
    >`
      SELECT u.id,
             u.email,
             COALESCE(COUNT(nv.id), 0) AS "voteCount"
      FROM "User" u
      LEFT JOIN "NoteData" n ON n."userId" = u.id
      LEFT JOIN "NoteVote" nv ON nv."noteId" = n.id
      GROUP BY u.id, u.email
      ORDER BY "voteCount" DESC, u.id ASC
    `;

    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        email: r.email,
        voteCount: Number(r.voteCount),
      })),
    );
  } catch (error) {
    console.error('[GET /api/users] Prisma error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
