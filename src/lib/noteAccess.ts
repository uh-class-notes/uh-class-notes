import { NoteVisibility } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function canUserAccessNote(
  note: { id: number; userId: number; visibility: NoteVisibility },
  userId: number,
) {
  if (note.visibility === NoteVisibility.PUBLIC || note.userId === userId) {
    return true;
  }

  const groupShare = await prisma.studyGroupNote.findFirst({
    where: {
      noteId: note.id,
      group: { members: { some: { userId } } },
    },
    select: { groupId: true },
  });

  return groupShare !== null;
}
