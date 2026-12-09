import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  const resultUrl = new URL('/auth/verification-result', request.url);

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    resultUrl.searchParams.set('status', 'invalid');
    return NextResponse.redirect(resultUrl);
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const now = new Date();
  const status = await prisma.$transaction(async (transaction) => {
    const verification = await transaction.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: { userId: true, expiresAt: true },
    });

    if (!verification) return 'invalid';

    if (verification.expiresAt <= now) {
      await transaction.emailVerificationToken.delete({ where: { tokenHash } });
      return 'expired';
    }

    await transaction.user.update({
      where: { id: verification.userId },
      data: { emailVerifiedAt: now },
    });
    await transaction.emailVerificationToken.delete({ where: { tokenHash } });

    return 'success';
  });

  resultUrl.searchParams.set('status', status);
  return NextResponse.redirect(resultUrl);
}
