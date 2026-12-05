'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function toggleVote(noteId: number) {
  const session = await auth();
  const email = session?.user?.email;

  if (!email) {
    throw new Error('You must be logged in to vote.');
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!user) {
    throw new Error('User not found.');
  }

  const existing = await prisma.noteVote.findUnique({
    where: {
      userId_noteId: { userId: user.id, noteId },
    },
  });

  if (existing) {
    await prisma.noteVote.delete({ where: { id: existing.id } });
  } else {
    await prisma.noteVote.create({
      data: { userId: user.id, noteId },
    });
  }

  revalidatePath('/notes');
  revalidatePath(`/notes/${noteId}`);

  return { voted: !existing };
}
