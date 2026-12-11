'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { NoteClassFilter } from '@/lib/noteClassFilters';
import { formatSemesterName } from '@/lib/class-format';
import { parsePdfScheduleInfo } from '@/lib/pdfSchedule';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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

  try {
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
  } catch (error) {
    console.error('Failed to save note class:', error);
    return {
      success: false as const,
      message: 'Could not save class. The database may need its latest migrations.',
    };
  }

  revalidatePath('/notes');
  return { success: true as const };
}

export async function importSavedNoteClassesFromPdf(formData: FormData) {
  const file = formData.get('schedulePdf');
  if (!(file instanceof File)) {
    return { success: false as const, message: 'Choose a PDF registration file.' };
  }
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return { success: false as const, message: 'Upload a PDF registration file.' };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { success: false as const, message: 'The PDF must be 10 MB or smaller.' };
  }

  const { PDFParse } = await import('pdf-parse');
  let text = '';
  const workerPath = path.join(
    process.cwd(),
    'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
  );
  PDFParse.setWorker(pathToFileURL(workerPath).href);
  const parser = new PDFParse({ data: Buffer.from(await file.arrayBuffer()) });
  try {
    const result = await parser.getText();
    text = result.text;
  } catch (error) {
    console.error('PDF schedule import failed:', error);
    return { success: false as const, message: 'Unable to read this PDF.' };
  } finally {
    await parser.destroy();
  }

  const scheduleInfo = parsePdfScheduleInfo(text);
  const crns = scheduleInfo.crns;
  if (crns.length === 0) {
    return { success: false as const, message: 'No CRNs were found in this PDF.' };
  }

  const parsedYear = scheduleInfo.year;
  const parsedTermCode = scheduleInfo.termCode;

  const offerings = await prisma.offering.findMany({
    where: {
      crn: { in: crns },
      ...(parsedYear && parsedTermCode
        ? { term: { is: { year: parsedYear, semester: parsedTermCode } } }
        : parsedYear
          ? { term: { is: { year: parsedYear } } }
          : {}),
    },
    include: {
      term: { select: { year: true, semester: true } },
      course: { select: { subjcode: true, crsenumb: true } },
    },
  });

  if (offerings.length === 0) {
    return {
      success: false as const,
      message: 'No courses from this PDF were found in the catalog.',
    };
  }

  const selections = offerings.map((offering) => ({
    year: String(offering.term.year),
    semester: formatSemesterName(offering.term.semester),
    subjcode: offering.course.subjcode,
    crsenumb: offering.course.crsenumb,
    section: offering.seqnumb,
  }));

  const userId = await getCurrentUserId();
  if (userId) {
    await Promise.all(selections.map((selection) =>
      prisma.savedNoteClass.upsert({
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
      }),
    ));
    revalidatePath('/notes');
  }

  return {
    success: true as const,
    selections,
    foundCount: offerings.length,
    message: `${offerings.length} ${offerings.length === 1 ? 'class' : 'classes'} found in the PDF.`,
  };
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

  let removed;
  try {
    removed = await prisma.savedNoteClass.deleteMany({
      where: { id, userId },
    });
  } catch (error) {
    console.error('Failed to remove saved note class:', error);
    return {
      success: false as const,
      message: 'Could not remove class. The database may need its latest migrations.',
    };
  }
  if (removed.count === 0) {
    return {
      success: false as const,
      message: 'The saved class was not found.',
    };
  }

  revalidatePath('/notes');
  return { success: true as const };
}
