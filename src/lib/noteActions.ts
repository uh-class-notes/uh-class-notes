'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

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

export async function createNote(formData: FormData) {
  const user = await loggedInProtectedPage();
  const title = readRequiredText(formData, 'title', 'Title');
  const semester = readRequiredText(formData, 'semester', 'Semester');
  const subjcode = readRequiredText(formData, 'subjcode', 'Subject code');
  const crsenumb = readRequiredText(formData, 'crsenumb', 'Course number');
  const section = readOptionalText(formData, 'section');
  const instructor = readOptionalText(formData, 'instructor');
  const textContent = readOptionalText(formData, 'textContent');
  const imageUrl = readOptionalText(formData, 'imageUrl');
  const image = formData.get('image');

  let fileData: Uint8Array<ArrayBuffer> | null = null;
  let fileName: string | null = null;
  let fileMimeType: string | null = null;

  if (image instanceof File && image.size > 0) {
    if (!image.type.startsWith('image/')) {
      throw new Error('The uploaded file must be an image.');
    }

    if (image.size > 5 * 1024 * 1024) {
      throw new Error('The image must be 5 MB or smaller.');
    }

    fileData = Buffer.from(await image.arrayBuffer());
    fileName = image.name;
    fileMimeType = image.type;
  }

  if (!textContent && !imageUrl && !fileData) {
    throw new Error('Enter note text or provide an image.');
  }

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    select: { id: true },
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
      textContent,
      imageUrl,
      fileData,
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
}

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

  const image = formData.get('image');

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

  // Keep the existing attachment by default.
  let fileData = existingNote.fileData;
  let fileName = existingNote.fileName;
  let fileMimeType = existingNote.fileMimeType;
  let imageUrl = existingNote.imageUrl;

  // Replace the existing image if a new one is uploaded.
  if (image instanceof File && image.size > 0) {
    if (!image.type.startsWith('image/')) {
      throw new Error('The uploaded file must be an image.');
    }

    if (image.size > 5 * 1024 * 1024) {
      throw new Error('The image must be 5 MB or smaller.');
    }

    fileData = Buffer.from(await image.arrayBuffer());
    fileName = image.name;
    fileMimeType = image.type;
    imageUrl = null;
  }

  if (!textContent && !imageUrl && !fileData) {
    throw new Error('Enter note text or provide an image.');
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
      fileData,
      fileName,
      fileMimeType,
      imageUrl,
    },
  });

  if (result.count === 0) {
    throw new Error('Note not found or permission denied.');
  }

  revalidatePath('/yournote');
  revalidatePath('/notes');
  revalidatePath(`/notes/${noteId}`);

  redirect('/yournote');
}
