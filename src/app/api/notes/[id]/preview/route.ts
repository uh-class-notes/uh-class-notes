import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { canUserAccessNote } from '@/lib/noteAccess';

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
    select: {
      previewData: true,
      fileMimeType: true,
      visibility: true,
      userId: true,
    },
  });
  if (!note?.previewData || note.fileMimeType !== 'application/pdf') {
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
    if (
      !viewer ||
      !(await canUserAccessNote(
        { id: noteId, userId: note.userId, visibility: note.visibility },
        viewer.id,
      ))
    ) {
      return new Response('Not found', { status: 404 });
    }
  }

  const previewData = Buffer.from(note.previewData);
  const pngSignature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const contentType = previewData
    .subarray(0, pngSignature.length)
    .equals(pngSignature)
    ? 'image/png'
    : 'image/jpeg';

  return new Response(previewData, {
    headers: {
      'Cache-Control':
        note.visibility === 'PUBLIC'
          ? 'public, max-age=86400, stale-while-revalidate=604800'
          : 'private, no-store',
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
