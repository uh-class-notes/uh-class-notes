'use server';

import { hash } from 'bcrypt';
import { prisma } from './prisma';
import {
  isHawaiiEduEmail,
  normalizeEmailAddress,
} from './email-validation';

export async function createUser(credentials: { email: string; password: string }) {
  if (
    typeof credentials.email !== 'string' ||
    !isHawaiiEduEmail(credentials.email)
  ) {
    throw new Error('Only @hawaii.edu email addresses can register.');
  }

  const email = normalizeEmailAddress(credentials.email);
  const password = await hash(credentials.password, 10);
  await prisma.user.create({
    data: {
      email,
      password,
    },
  });
}

export async function changePassword(credentials: { email: string; password: string }) {
  const password = await hash(credentials.password, 10);
  await prisma.user.update({
    where: { email: credentials.email },
    data: {
      password,
    },
  });
}
