import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { REWARDS } from '@/lib/rewards';

export async function GET() {
  const session = await auth();
  const email = session?.user?.email;

  if (!email) {
    return NextResponse.json(
      { error: 'You must be signed in.' },
      { status: 401 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, upvoteCredits: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  const redemptions = await prisma.rewardRedemption.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: {
      rewardId: true,
      rewardName: true,
      creditCost: true,
      createdAt: true,
    },
  });
  const totalUpvotes = await prisma.voteCredit.count({
    where: { note: { userId: user.id } },
  });

  return NextResponse.json({
    credits: user.upvoteCredits,
    totalUpvotes,
    redemptions,
  });
}

export async function POST(request: Request) {
  const session = await auth();
  const email = session?.user?.email;

  if (!email) {
    return NextResponse.json(
      { error: 'You must be signed in.' },
      { status: 401 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  if (
    typeof body !== 'object' ||
    body === null ||
    !('rewardId' in body) ||
    typeof body.rewardId !== 'string'
  ) {
    return NextResponse.json(
      { error: 'A valid rewardId is required.' },
      { status: 400 },
    );
  }

  const reward = REWARDS.find((item) => item.id === body.rewardId);
  if (!reward) {
    return NextResponse.json({ error: 'Reward not found.' }, { status: 404 });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  const result = await prisma.$transaction(async (transaction) => {
    const alreadyRedeemed = await transaction.rewardRedemption.findUnique({
      where: {
        userId_rewardId: { userId: user.id, rewardId: reward.id },
      },
      select: { id: true },
    });

    if (alreadyRedeemed) {
      return { kind: 'already-redeemed' as const };
    }

    const debit = await transaction.user.updateMany({
      where: { id: user.id, upvoteCredits: { gte: reward.creditCost } },
      data: { upvoteCredits: { decrement: reward.creditCost } },
    });

    if (debit.count === 0) {
      return { kind: 'insufficient-credits' as const };
    }

    const redemption = await transaction.rewardRedemption.create({
      data: {
        userId: user.id,
        rewardId: reward.id,
        rewardName: reward.name,
        creditCost: reward.creditCost,
      },
      select: {
        rewardId: true,
        rewardName: true,
        creditCost: true,
        createdAt: true,
      },
    });

    const updatedUser = await transaction.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { upvoteCredits: true },
    });

    return {
      kind: 'redeemed' as const,
      credits: updatedUser.upvoteCredits,
      redemption,
    };
  });

  if (result.kind === 'already-redeemed') {
    return NextResponse.json(
      { error: 'You have already redeemed this reward.' },
      { status: 409 },
    );
  }

  if (result.kind === 'insufficient-credits') {
    return NextResponse.json(
      { error: 'Not enough upvote credits.' },
      { status: 409 },
    );
  }

  return NextResponse.json(result);
}
