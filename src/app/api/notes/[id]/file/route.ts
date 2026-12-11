import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { canUserAccessNote } from '@/lib/noteAccess';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const noteId = Number(id);
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    return new Response('Not found', { status: 404 });
  }

  const note = await prisma.noteData.findUnique({
    where: { id: noteId },
    select: {
      fileData: true,
      fileName: true,
      fileMimeType: true,
      visibility: true,
      userId: true,
    },
  });
  if (!note?.fileData || !note.fileName || !note.fileMimeType) {
    return new Response('Not found', { status: 404 });
  }
  if (note.visibility === 'PRIVATE') {
    const session = await auth();
    if (!session?.user?.email) {
      return new Response('Not found', { status: 404 });
    }
    const viewer = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!viewer || !(await canUserAccessNote(
      { id: noteId, userId: note.userId, visibility: note.visibility },
      viewer.id,
    ))) {
      return new Response('Not found', { status: 404 });
    }
  }

  const fallbackName = note.fileName.replace(/[^\x20-\x7E"\\]/g, '_');
  const encodedName = encodeURIComponent(note.fileName).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  const download = new URL(request.url).searchParams.get('download') === '1';
  return new Response(Buffer.from(note.fileData), {
    headers: {
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
      'Content-Type': note.fileMimeType,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
