'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { NoteVisibility } from '@prisma/client';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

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

function readRequiredText(
  formData: FormData,
  field: string,
  label: string,
) {
  const value = formData.get(field);

  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} is required.`);
  }

  return value.trim();
}

function readOptionalText(
  formData: FormData,
  field: string,
) {
  const value = formData.get(field);

  return typeof value === 'string' && value.trim()
    ? value.trim()
    : null;
}

// Shared file-upload helper.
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
    throw new Error(
      'Upload an image, PDF, or common document file.',
    );
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error(
      'The uploaded file must be 5 MB or smaller.',
    );
  }

  const fileName =
    file.name.split(/[\\/]/).pop() || 'attachment';

  const fileData = Buffer.from(await file.arrayBuffer());

  return {
    fileData,
    fileName,
    fileMimeType,
  };
}

// Create a new note.
export async function createNote(formData: FormData) {
  const user = await loggedInProtectedPage();

  const title = readRequiredText(formData, 'title', 'Title');
  const semester = readRequiredText(formData, 'semester', 'Semester');
  const subjcode = readRequiredText(formData, 'subjcode', 'Subject code');
  const crsenumb = readRequiredText(formData, 'crsenumb', 'Course number');
  const section = readOptionalText(formData, 'section');
  const instructor = readOptionalText(formData, 'instructor');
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

  const attachment = await readUploadedFile(formData);

  if (!textContent && !imageUrl && !attachment) {
    throw new Error('Enter note text or provide a file.');
  }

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

  await prisma.noteData.create({
    data: {
      title,
      userId: dbUser.id,
      semester,
      subjcode,
      crsenumb,
      section,
      instructor,
      visibility,
      textContent,
      imageUrl,
      fileData: attachment?.fileData ?? null,
      fileName: attachment?.fileName ?? null,
      fileMimeType: attachment?.fileMimeType ?? null,
    },
  });

  revalidatePath('/yournote');
  revalidatePath('/notes');

  redirect('/yournote');
}

// Delete an existing note.
export async function deleteNote(noteId: number) {
  const user = await loggedInProtectedPage();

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

  const result = await prisma.noteData.deleteMany({
    where: {
      id: noteId,
      userId: dbUser.id,
    },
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
  const section = readOptionalText(formData, 'section');
  const instructor = readOptionalText(formData, 'instructor');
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
//comment
  // Preserve the original attachment if no new file is selected.
  const fileData =
    attachment?.fileData ?? existingNote.fileData;

  const imageUrl =
    attachment ? null : existingNote.imageUrl;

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
      section,
      instructor,
      textContent,

      // Only update attachment fields if a new file is uploaded.
      ...(attachment
        ? {
          fileData: attachment.fileData,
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
