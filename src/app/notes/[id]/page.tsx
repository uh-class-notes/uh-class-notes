import { Card } from 'react-bootstrap';
import { ArrowLeftShort } from 'react-bootstrap-icons';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { getNoteImage } from '@/lib/noteImage';
import { formatCourseNumber, formatSectionNumber } from '@/lib/class-format';
import { prisma } from '@/lib/prisma';
import { canUserAccessNote } from '@/lib/noteAccess';

const NoteDetailPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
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
  if (note.visibility === 'PRIVATE') {
    const session = await auth();
    if (!session?.user?.email) notFound();
    const owner = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!owner || !(await canUserAccessNote(note, owner.id))) notFound();
  }
  const image = getNoteImage(note.fileData, note.fileMimeType, note.imageUrl);
  const isPdf = note.fileName?.toLowerCase().endsWith('.pdf');

  return (
    <main className="container py-4">
      <Link href="/notes" className="text-decoration-none">
        <ArrowLeftShort /> Back to notes
      </Link>
      <Card className="mt-3">
        <div className="card-body">
          <h1>{note.title}</h1>
          <p className="mb-1">
            {note.subjcode} {formatCourseNumber(note.crsenumb)}
            {note.section
              ? `, Section ${formatSectionNumber(note.section)}`
              : ''}
          </p>
          <p className="mb-1">{note.semester}</p>
          {note.noteDate && (
            <p className="mb-1">
              Date: {note.noteDate.toISOString().slice(0, 10)}
            </p>
          )}
          {note.instructor && (
            <p className="mb-1">Instructor: {note.instructor}</p>
          )}
          <p className="mb-1">
            Visibility: {note.visibility === 'PUBLIC' ? 'Public' : 'Private'}
          </p>
          <p>Posted by {note.user.email}</p>

          <hr />

          {note.textContent && (
            <div className="mb-4" style={{ whiteSpace: 'pre-wrap' }}>
              {note.textContent}
            </div>
          )}

          {isPdf ? (
            <iframe
              src={`/api/notes/${note.id}/file`}
              title={`${note.title} PDF`}
              className="border border-dark rounded mb-4"
              style={{ width: '100%', height: '600px' }}
            />
          ) : image ? (
            <img
              src={image}
              alt={`${note.title} image`}
              className="img-fluid mb-4"
            />
          ) : null}

          {note.fileName && (
            <div>
              <a
                href={`/api/notes/${note.id}/file?download=1`}
                download={note.fileName}
              >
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
