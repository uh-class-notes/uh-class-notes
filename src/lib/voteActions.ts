'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function setNoteVote(noteId: number, shouldVote: boolean) {
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    throw new Error('Invalid note.');
  }
  if (typeof shouldVote !== 'boolean') {
    throw new Error('Invalid vote state.');
  }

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

  const result = await prisma.$transaction(async (transaction) => {
    let changed = false;
    const note = await transaction.noteData.findUnique({
      where: { id: noteId },
      select: { userId: true },
    });

    if (!note) {
      throw new Error('Note not found.');
    }

    if (shouldVote) {
      const createdVote = await transaction.noteVote.createMany({
        data: { userId: user.id, noteId },
        skipDuplicates: true,
      });
      changed = createdVote.count === 1;

      if (changed) {
        const createdCredit = await transaction.voteCredit.createMany({
          data: { voterId: user.id, noteId },
          skipDuplicates: true,
        });

        if (createdCredit.count === 1) {
          await transaction.user.update({
            where: { id: note.userId },
            data: { upvoteCredits: { increment: 1 } },
          });
        }
      }
    } else {
      const deletedVote = await transaction.noteVote.deleteMany({
        where: { userId: user.id, noteId },
      });
      changed = deletedVote.count === 1;

      if (changed) {
        const deletedCredit = await transaction.voteCredit.deleteMany({
          where: { voterId: user.id, noteId },
        });

        if (deletedCredit.count === 1) {
          await transaction.user.updateMany({
            where: { id: note.userId, upvoteCredits: { gt: 0 } },
            data: { upvoteCredits: { decrement: 1 } },
          });
        }
      }
    }

    const count = await transaction.noteVote.count({ where: { noteId } });
    return { voted: shouldVote, changed, count };
  });

  revalidatePath('/notes');
  revalidatePath('/yournote');
  revalidatePath(`/notes/${noteId}`);
  revalidatePath('/account');

  return result;
}
