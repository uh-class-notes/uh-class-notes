'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { NoteVisibility, Role } from '@prisma/client';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';
import {
  formatDatabaseDate,
  getAllowedClassDates,
  type ClassMeetingSchedule,
} from '@/lib/class-schedule';

const allowedUploadTypes: Record<string, string> = {
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.csv': 'text/csv',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.odt': 'application/vnd.oasis.opendocument.text',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.webp': 'image/webp',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function readRequiredText(formData: FormData, field: string, label: string) {
  const value = formData.get(field);
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} is required.`);
  }
  return value.trim();
}

function readOptionalText(formData: FormData, field: string) {
  const value = formData.get(field);
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readPdfPreview(formData: FormData) {
  const value = readOptionalText(formData, 'pdfPreview');
  if (!value) return null;

  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) {
    throw new Error('The PDF preview image is invalid.');
  }

  const previewData = Buffer.from(match[1], 'base64');
  if (
    previewData.length > 400 * 1024 ||
    previewData[0] !== 0xff ||
    previewData[1] !== 0xd8 ||
    previewData[2] !== 0xff
  ) {
    throw new Error('The PDF preview image is invalid or too large.');
  }

  return previewData;
}

async function resolveOffering(
  semester: string,
  subjcode: string,
  crsenumb: string,
  section: string,
) {
  const semesterMatch = /^(Fall|Spring|Summer|Term \d+) (\d{4})$/.exec(
    semester,
  );
  if (!semesterMatch) {
    throw new Error('Select a valid semester from the class catalog.');
  }

  const semesterCode =
    semesterMatch[1] === 'Fall'
      ? '10'
      : semesterMatch[1] === 'Spring'
        ? '20'
        : semesterMatch[1] === 'Summer'
          ? '30'
          : semesterMatch[1].slice('Term '.length);
  const year = Number(semesterMatch[2]);
  const offering = await prisma.offering.findFirst({
    where: {
      term: {
        is: {
          year,
          semester: semesterCode,
        },
      },
      course: {
        is: {
          subjcode,
          crsenumb,
        },
      },
      seqnumb: section,
    },
    select: {
      lastName: true,
      meetings: {
        select: {
          days: true,
          startDate: true,
          endDate: true,
        },
      },
    },
  });

  if (!offering) {
    throw new Error('Select a class and section from the class catalog.');
  }

  return {
    section,
    instructor: section ? offering.lastName : null,
    meetings: offering.meetings.map((meeting) => ({
      days: meeting.days,
      startDate: formatDatabaseDate(meeting.startDate),
      endDate: formatDatabaseDate(meeting.endDate),
    })),
  };
}

function readClassNoteDate(
  formData: FormData,
  meetings: ClassMeetingSchedule[],
) {
  const date = readRequiredText(formData, 'noteDate', 'Date');
  if (!getAllowedClassDates(meetings).includes(date)) {
    throw new Error(
      'Choose a date that matches the selected class schedule.',
    );
  }
  return new Date(`${date}T00:00:00.000Z`);
}

async function readUploadedFile(formData: FormData) {
  const file = formData.get('file');

  if (!(file instanceof File) || file.size === 0) {
    return null;
  }

  const extension = file.name
    .slice(file.name.lastIndexOf('.'))
    .toLowerCase();
  const fileMimeType = allowedUploadTypes[extension];

  if (!fileMimeType) {
    throw new Error('Upload an image, PDF, or common document file.');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('The uploaded file must be 5 MB or smaller.');
  }

  return {
    fileData: Buffer.from(await file.arrayBuffer()),
    fileName: file.name.split(/[\\/]/).pop() || 'attachment',
    fileMimeType,
  };
}

export async function createNote(formData: FormData) {
  const user = await loggedInProtectedPage();
  const title = readRequiredText(formData, 'title', 'Title');
  const semester = readRequiredText(formData, 'semester', 'Semester');
  const subjcode = readRequiredText(formData, 'subjcode', 'Subject code');
  const crsenumb = readRequiredText(formData, 'crsenumb', 'Course number');
  const classOffering = await resolveOffering(
    semester,
    subjcode,
    crsenumb,
    readRequiredText(formData, 'section', 'Section'),
  );
  const noteDate = readClassNoteDate(formData, classOffering.meetings);
  const visibilityValue = readRequiredText(formData, 'visibility', 'Visibility');
  if (
    visibilityValue !== NoteVisibility.PUBLIC &&
    visibilityValue !== NoteVisibility.PRIVATE
  ) {
    throw new Error('Visibility must be public or private.');
  }
  const visibility =
    visibilityValue === NoteVisibility.PUBLIC
      ? NoteVisibility.PUBLIC
      : NoteVisibility.PRIVATE;
  const textContent = readOptionalText(formData, 'textContent');
  const imageUrl = readOptionalText(formData, 'imageUrl');
  const file = formData.get('file');

  let fileData: Uint8Array<ArrayBuffer> | null = null;
  let previewData: Uint8Array<ArrayBuffer> | null = null;
  let fileName: string | null = null;
  let fileMimeType: string | null = null;
  if (file instanceof File && file.size > 0) {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    fileMimeType = allowedUploadTypes[extension] ?? null;
    if (!fileMimeType) {
      throw new Error('Upload an image, PDF, or common document file.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('The uploaded file must be 5 MB or smaller.');
    }
    fileName = file.name.split(/[\\/]/).pop() || 'attachment';
    fileData = Buffer.from(await file.arrayBuffer());
    if (fileMimeType === 'application/pdf') {
      previewData = readPdfPreview(formData);
    }
  }

  if (!textContent && !imageUrl && !fileData) {
    throw new Error('Enter note text or provide a file.');
  }

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    select: { id: true },
  });
  if (!dbUser) {
    redirect('/auth/signin');
  }

  const now = new Date();
  await prisma.noteData.create({
    data: {
      title,
      userId: dbUser.id,
      semester,
      subjcode,
      crsenumb,
      section: classOffering.section,
      instructor: classOffering.instructor,
      noteDate,
      createdAt: now,
      updatedAt: now,
      visibility,
      textContent,
      imageUrl,
      fileData,
      previewData,
      fileName,
      fileMimeType,
    },
  });

  revalidatePath('/yournote');
  revalidatePath('/notes');
  redirect('/yournote');
}

export async function deleteNote(noteId: number) {
  const user = await loggedInProtectedPage();

  const dbUser = await prisma.user.findUnique({
    where: {
      email: user.email,
    },
    select: {
      id: true,
      role: true,
    },
  });

  if (!dbUser) {
    redirect('/auth/signin');
  }

  const result = await prisma.noteData.deleteMany({
    where:
      dbUser.role === Role.ADMIN
        ? { id: noteId }
        : { id: noteId, userId: dbUser.id },
  });

  if (result.count === 0) {
    throw new Error('Note not found or permission denied.');
  }

  revalidatePath('/yournote');
  revalidatePath('/notes');
  revalidatePath(`/notes/${noteId}`);
}

// Update an existing note.
export async function updateNote(formData: FormData) {
  const user = await loggedInProtectedPage();

  const noteId = Number(formData.get('id'));

  if (!Number.isInteger(noteId) || noteId <= 0) {
    throw new Error('Invalid note ID.');
  }

  const title = readRequiredText(formData, 'title', 'Title');
  const semester = readRequiredText(formData, 'semester', 'Semester');
  const subjcode = readRequiredText(formData, 'subjcode', 'Subject code');
  const crsenumb = readRequiredText(formData, 'crsenumb', 'Course number');
  const classOffering = await resolveOffering(
    semester,
    subjcode,
    crsenumb,
    readRequiredText(formData, 'section', 'Section'),
  );
  const noteDate = readClassNoteDate(formData, classOffering.meetings);
  const visibilityValue = readRequiredText(formData, 'visibility', 'Visibility');
  if (
    visibilityValue !== NoteVisibility.PUBLIC &&
    visibilityValue !== NoteVisibility.PRIVATE
  ) {
    throw new Error('Visibility must be public or private.');
  }
  const textContent = readOptionalText(formData, 'textContent');

  const dbUser = await prisma.user.findUnique({
    where: {
      email: user.email,
    },
    select: {
      id: true,
    },
  });

  if (!dbUser) {
    redirect('/auth/signin');
  }

  const existingNote = await prisma.noteData.findFirst({
    where: {
      id: noteId,
      userId: dbUser.id,
    },
  });

  if (!existingNote) {
    throw new Error('Note not found or permission denied.');
  }

  // Read a replacement attachment, if provided.
  const attachment = await readUploadedFile(formData);
  const previewData =
    attachment?.fileMimeType === 'application/pdf'
      ? readPdfPreview(formData)
      : null;

  // Preserve the original attachment if no new file is selected.
  const fileData = attachment?.fileData ?? existingNote.fileData;
  const imageUrl = attachment ? null : existingNote.imageUrl;

  if (!textContent && !imageUrl && !fileData) {
    throw new Error('Enter note text or provide a file.');
  }

  const result = await prisma.noteData.updateMany({
    where: {
      id: noteId,
      userId: dbUser.id,
    },
    data: {
      title,
      semester,
      subjcode,
      crsenumb,
      section: classOffering.section,
      instructor: classOffering.instructor,
      noteDate,
      updatedAt: new Date(),
      visibility: visibilityValue,
      textContent,
      ...(attachment
        ? {
            fileData: attachment.fileData,
            previewData,
            fileName: attachment.fileName,
            fileMimeType: attachment.fileMimeType,
            imageUrl: null,
          }
        : {}),
    },
  });

  if (result.count === 0) {
    throw new Error('Note not found or permission denied.');
  }

  revalidatePath('/yournote');
  revalidatePath('/notes');
  revalidatePath(`/notes/${noteId}`);
  revalidatePath(`/notes/${noteId}/edit`);

  redirect('/yournote');
}
