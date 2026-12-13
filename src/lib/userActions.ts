'use server';

import { createHash, randomBytes } from 'node:crypto';
import { compare, hash } from 'bcrypt';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { sendVerificationEmail } from './email-delivery';
import { isHawaiiEduEmail, normalizeEmailAddress } from './email-validation';

export async function createUser(credentials: {
  email: string;
  password: string;
}) {
  if (
    !credentials ||
    typeof credentials.email !== 'string' ||
    !isHawaiiEduEmail(credentials.email)
  ) {
    throw new Error('Only @hawaii.edu email addresses are accepted.');
  }
  if (
    typeof credentials.password !== 'string' ||
    credentials.password.length < 6 ||
    credentials.password.length > 40
  ) {
    throw new Error('Password must be between 6 and 40 characters.');
  }

  const email = normalizeEmailAddress(credentials.email);
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerifiedAt: true },
  });

  if (existingUser?.emailVerifiedAt) {
    throw new Error(
      'An account with this email already exists. Please sign in.',
    );
  }

  const previouslyStoredToken = existingUser
    ? await prisma.emailVerificationToken.findUnique({
        where: { userId: existingUser.id },
      })
    : null;
  let userId = existingUser?.id;
  const isNewUser = !existingUser;

  if (!userId) {
    try {
      const newUser = await prisma.user.create({
        data: {
          email,
          password: await hash(credentials.password, 10),
          emailVerifiedAt: null,
        },
        select: { id: true },
      });
      userId = newUser.id;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new Error(
          'An account with this email already exists. Please sign in.',
        );
      }
      throw error;
    }
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.emailVerificationToken.upsert({
    where: { userId },
    update: { tokenHash, expiresAt },
    create: { userId, tokenHash, expiresAt },
  });

  try {
    await sendVerificationEmail(email, token);
  } catch (error) {
    console.error('Failed to send email verification.', error);

    if (isNewUser) {
      await prisma.user.delete({ where: { id: userId } });
    } else if (previouslyStoredToken) {
      await prisma.emailVerificationToken.update({
        where: { userId },
        data: {
          tokenHash: previouslyStoredToken.tokenHash,
          expiresAt: previouslyStoredToken.expiresAt,
        },
      });
    } else {
      await prisma.emailVerificationToken.deleteMany({ where: { userId } });
    }

    throw new Error(
      'Unable to send a verification email. Please try again later.',
    );
  }
}

export async function changePassword(credentials: {
  email: string;
  oldpassword: string;
  password: string;
}) {
  const user = await prisma.user.findUnique({
    where: { email: credentials.email },
    select: { password: true },
  });
  if (!user || !(await compare(credentials.oldpassword, user.password))) {
    return { success: false as const, message: 'Current password is incorrect.' };
  }

  const password = await hash(credentials.password, 10);
  await prisma.user.update({
    where: { email: credentials.email },
    data: {
      password,
    },
  });
  return { success: true as const };
}
