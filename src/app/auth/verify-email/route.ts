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
  const verification = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    select: { expiresAt: true },
  });
  if (!verification) {
    resultUrl.searchParams.set('status', 'invalid');
    return NextResponse.redirect(resultUrl);
  }

  if (verification.expiresAt <= new Date()) {
    resultUrl.searchParams.set('status', 'expired');
    return NextResponse.redirect(resultUrl);
  }

  const confirmationUrl = new URL('/auth/verify-email/confirm', request.url);
  confirmationUrl.searchParams.set('token', token);
  return NextResponse.redirect(confirmationUrl);
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const token = formData.get('token');
  const resultUrl = new URL('/auth/verification-result', request.url);

  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    resultUrl.searchParams.set('status', 'invalid');
    return NextResponse.redirect(resultUrl, { status: 303 });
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
      const deleted = await transaction.emailVerificationToken.deleteMany({
        where: { tokenHash, expiresAt: { lte: now } },
      });
      return deleted.count === 1 ? 'expired' : 'invalid';
    }

    const deleted = await transaction.emailVerificationToken.deleteMany({
      where: { tokenHash, expiresAt: { gt: now } },
    });
    if (deleted.count !== 1) return 'invalid';

    await transaction.user.update({
      where: { id: verification.userId },
      data: { emailVerifiedAt: now },
    });

    return 'success';
  });

  resultUrl.searchParams.set('status', status);
  return NextResponse.redirect(resultUrl, { status: 303 });
}
