import { prisma } from '@/lib/prisma';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const noteId = Number(id);
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    return new Response('Not found', { status: 404 });
  }

  const note = await prisma.noteData.findUnique({
    where: { id: noteId },
    select: { fileData: true, fileName: true, fileMimeType: true },
  });
  if (!note?.fileData || !note.fileName || !note.fileMimeType) {
    return new Response('Not found', { status: 404 });
  }

  const fallbackName = note.fileName.replace(/[^\x20-\x7E"\\]/g, '_');
  const encodedName = encodeURIComponent(note.fileName).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new Response(Buffer.from(note.fileData), {
    headers: {
      'Content-Disposition': `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
      'Content-Type': note.fileMimeType,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
