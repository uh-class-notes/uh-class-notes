"use server";

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma'; // ← use the shared client

export async function toggleNoteBookmark(noteId: number) {
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    throw new Error('Invalid note.');
  }

  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be signed in to bookmark a note.');
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) throw new Error('User not found.');

  const existing = await prisma.noteBookmark.findUnique({
    where: { userId_noteId: { userId: user.id, noteId } },
  });

  if (existing) {
    await prisma.noteBookmark.delete({ where: { id: existing.id } });
  } else {
    await prisma.noteBookmark.create({ data: { userId: user.id, noteId } });
  }

  revalidatePath('/notes');
  revalidatePath(`/notes/${noteId}`);
  revalidatePath('/bookmarks');

  return { bookmarked: !existing };
}
