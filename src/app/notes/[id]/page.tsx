import { Card, Row, Col, Container } from 'react-bootstrap';
import { Bookmark, Download, ArrowLeftShort } from 'react-bootstrap-icons';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getNoteImage } from '@/lib/noteImage';

const NoteDetailPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const noteId = Number(id);

  if (!Number.isInteger(noteId) || noteId <= 0) {
    notFound();
  }

  const note = await prisma.noteData.findUnique({
    where: {
      id: noteId,
    },
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  });

  if (!note) {
    notFound();
  }

  const image = getNoteImage(note);

  return (
    <main className="container py-4">
      <Link href="/notes" className="text-decoration-none">
        <ArrowLeftShort /> Back
      </Link>

      <Card>
        <Container fluid className="py-3">
          <Row>
            <Col className="justify-content-start">
              <h3>{note.title}</h3>
            </Col>

            <Col className="d-flex justify-content-end">
              <Download size={25} className="m-2" />
              <Bookmark size={25} className="m-2" />
            </Col>
          </Row>

          <Row className="mt-2">
            <p>{note.subjcode} {note.crsenumb}</p>
            <p>{note.semester}</p>
            <p>{note.user.email}</p>
          </Row>

          <hr />

          {note.textContent && (
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {note.textContent}
            </p>
          )}

          {image && (
            <div className="text-center mt-3">
              <img
                src={image}
                alt={note.title}
                className="img-fluid rounded"
                style={{ maxWidth: '100%' }}
              />
            </div>
          )}
        </Container>
      </Card>
    </main>
  );
};

export default NoteDetailPage;