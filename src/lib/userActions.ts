'use server';

import { hash } from 'bcrypt';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export async function createUser(credentials: { email: string; password: string }) {
  const password = await hash(credentials.password, 10);
  try {
    await prisma.user.create({
      data: {
        email: credentials.email,
        password,
      },
    });
    return { success: true as const };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return { success: false as const };
    }
    throw error;
  }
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
