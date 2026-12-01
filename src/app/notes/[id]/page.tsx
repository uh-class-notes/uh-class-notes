import { Card } from 'react-bootstrap';
import { ArrowLeftShort } from 'react-bootstrap-icons';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getNoteImage } from '@/lib/noteImage';
import { prisma } from '@/lib/prisma';

const NoteDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const noteId = Number(id);
  if (!Number.isSafeInteger(noteId) || noteId < 1) notFound();

  const note = await prisma.noteData.findUnique({
    where: { id: noteId },
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  });
  if (!note) notFound();
  const image = getNoteImage(
    note.fileData,
    note.fileMimeType,
    note.imageUrl,
  );

  return (
    <main className="container py-4">
      <Link href="/notes" className="text-decoration-none">
        <ArrowLeftShort /> Back to notes
      </Link>
      <Card className="mt-3">
        <div className="card-body">
          <h1>{note.title}</h1>
          <p className="mb-1">
            {note.subjcode} {note.crsenumb}
            {note.section ? `, Section ${note.section}` : ''}
          </p>
          <p className="mb-1">{note.semester}</p>
          {note.instructor && <p className="mb-1">Instructor: {note.instructor}</p>}
          <p>Posted by {note.user.email}</p>

          <hr />

          {note.textContent && (
            <div className="mb-4" style={{ whiteSpace: 'pre-wrap' }}>
              {note.textContent}
            </div>
          )}

          {image && (
            <img
              src={image}
              alt={`${note.title} image`}
              className="img-fluid mb-4"
            />
          )}

          {note.fileName && (
            <div>
              <a href={`/api/notes/${note.id}/file`} download={note.fileName}>
                Download {note.fileName}
              </a>
            </div>
          )}
        </div>
      </Card>
    </main>
  );
};

export default NoteDetailPage;