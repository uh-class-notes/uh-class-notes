'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { NoteClassFilter } from '@/lib/noteClassFilters';

async function getCurrentUserId() {
  const session = await auth();
  if (!session?.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  return user?.id ?? null;
}

function getTermCode(semester: string) {
  const knownCodes: Record<string, string> = {
    Fall: '10',
    Spring: '20',
    Summer: '30',
  };
  if (knownCodes[semester]) return knownCodes[semester];
  return /^Term (.+)$/.exec(semester)?.[1] ?? null;
}

function isValidSelection(value: unknown): value is NoteClassFilter {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('year' in value) ||
    !('semester' in value) ||
    !('subjcode' in value) ||
    !('crsenumb' in value) ||
    !('section' in value)
  ) {
    return false;
  }

  return (
    typeof value.year === 'string' &&
    /^\d{4}$/.test(value.year) &&
    typeof value.semester === 'string' &&
    value.semester.length > 0 &&
    typeof value.subjcode === 'string' &&
    value.subjcode.length > 0 &&
    typeof value.crsenumb === 'string' &&
    value.crsenumb.length > 0 &&
    typeof value.section === 'string' &&
    value.section.length > 0
  );
}

export async function addSavedNoteClass(selection: NoteClassFilter) {
  if (!isValidSelection(selection)) {
    return { success: false as const, message: 'Select a valid class.' };
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return {
      success: false as const,
      message: 'Sign in to save classes to your account.',
    };
  }

  const termCode = getTermCode(selection.semester);
  if (!termCode) {
    return { success: false as const, message: 'Select a valid semester.' };
  }

  const offering = await prisma.offering.findFirst({
    where: {
      seqnumb: selection.section,
      term: {
        is: { year: Number(selection.year), semester: termCode },
      },
      course: {
        is: {
          subjcode: selection.subjcode,
          crsenumb: selection.crsenumb,
        },
      },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });

  if (!offering) {
    return {
      success: false as const,
      message: 'That class is no longer available in the catalog.',
    };
  }

  await prisma.savedNoteClass.upsert({
    where: {
      userId_year_semester_subjcode_crsenumb_section: {
        userId,
        year: Number(selection.year),
        semester: selection.semester,
        subjcode: selection.subjcode,
        crsenumb: selection.crsenumb,
        section: selection.section,
      },
    },
    update: { showInNotes: true },
    create: {
      userId,
      year: Number(selection.year),
      semester: selection.semester,
      subjcode: selection.subjcode,
      crsenumb: selection.crsenumb,
      section: selection.section,
      showInNotes: true,
    },
  });

  revalidatePath('/notes');
  return { success: true as const };
}

export async function updateSavedNoteClassVisibility(
  id: number,
  showInNotes: boolean,
) {
  if (!Number.isSafeInteger(id) || id < 1 || typeof showInNotes !== 'boolean') {
    return { success: false as const, message: 'Select a valid saved class.' };
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return {
      success: false as const,
      message: 'Sign in to manage your saved classes.',
    };
  }

  const updated = await prisma.savedNoteClass.updateMany({
    where: { id, userId },
    data: { showInNotes },
  });
  if (updated.count === 0) {
    return {
      success: false as const,
      message: 'The saved class was not found.',
    };
  }

  revalidatePath('/notes');
  return { success: true as const };
}

export async function removeSavedNoteClass(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) {
    return { success: false as const, message: 'Select a valid saved class.' };
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return {
      success: false as const,
      message: 'Sign in to manage your saved classes.',
    };
  }

  const removed = await prisma.savedNoteClass.deleteMany({
    where: { id, userId },
  });
  if (removed.count === 0) {
    return {
      success: false as const,
      message: 'The saved class was not found.',
    };
  }

  revalidatePath('/notes');
  return { success: true as const };
}
