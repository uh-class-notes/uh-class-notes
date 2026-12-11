'use server';

import { revalidatePath } from 'next/cache';
import { Role } from '@prisma/client';
import { auth } from '@/lib/auth';
import { canUserAccessNote } from '@/lib/noteAccess';
import { prisma } from '@/lib/prisma';

type ReportResult =
  | { success: true; reported: boolean; count: number }
  | { success: false; message: string };

export async function reportNote(noteId: number): Promise<ReportResult> {
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    return { success: false, message: 'Invalid note.' };
  }

  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return { success: false, message: 'Sign in to report notes.' };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });
  if (!user) {
    return { success: false, message: 'Your account could not be found.' };
  }

  const note = await prisma.noteData.findUnique({
    where: { id: noteId },
    select: { id: true, userId: true, visibility: true },
  });
  if (
    !note ||
    (user.role !== Role.ADMIN && !(await canUserAccessNote(note, user.id)))
  ) {
    return { success: false, message: 'This note is not available to report.' };
  }

  await prisma.noteReport.upsert({
    where: { userId_noteId: { userId: user.id, noteId } },
    create: { userId: user.id, noteId },
    update: {},
  });

  const count = await prisma.noteReport.count({ where: { noteId } });

  revalidatePath('/notes');
  revalidatePath('/admin');
  revalidatePath('/yournote');
  revalidatePath(`/notes/${noteId}`);

  return { success: true, reported: true, count };
}
