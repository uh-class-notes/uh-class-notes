import { Col, Container, Row } from 'react-bootstrap';
import Link from 'next/link';
import NoteCard from '@/components/NoteCard';
import { prisma } from '@/lib/prisma';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { getNoteImage } from '@/lib/noteImage';
import { formatCourseNumber } from '@/lib/class-format';

const YourNotesPage = async () => {
  // Get the logged-in user.
  const user = await loggedInProtectedPage();

  // Find the user in the database.
  const dbUser = await prisma.user.findUniqueOrThrow({
    where: {
      email: user.email,
    },
  });

  // Retrieve only the notes created by this user.
  const notes = await prisma.noteData.findMany({
    where: {
      userId: dbUser.id,
    },
    orderBy: {
      id: 'desc',
    },
  });

  return (
    <Container fluid className="py-5">

      <Row className="pt-4" id="blockbackground">
        <Col className="mx-3">
          <h1>YOUR NOTES</h1>
          <p>View all the notes you have created here</p>
        </Col>
      </Row>
      <Row className="p-3 mb-5" style={{ backgroundColor: 'rgb(224, 224, 224)' }}>
        <Col md={8}>
          <p className="form-label">Search for a class</p>
          <input
            type="text"
            placeholder="Class name..."
            className="form-control mb-4"
          />
        </Col>
        <Col md="auto" className="d-flex align-items-end">
          <Link href="/create" className="btn btn-primary">
            Create Note
          </Link>
        </Col>
      </Row>

      {notes.length === 0 ? (
        <div className="text-center py-5">
          <h4>You have not created any notes yet.</h4>
          <p>Create your first note to get started.</p>
        </div>
      ) : (
        <Row xs={1} md={2} lg={3} className="g-4">
          {notes.map((note) => (
            <Col key={note.id}>
              <NoteCard
                id={note.id}
                title={note.title}
                description={note.textContent ?? ''}
                author={dbUser.email}
                course={`${note.subjcode} ${formatCourseNumber(note.crsenumb)}`}
                semester={note.semester}
                section={note.section}
                instructor={note.instructor}
                noteDate={note.noteDate}
                createdAt={note.createdAt}
                updatedAt={note.updatedAt}
                fileName={note.fileName}
                visibility={note.visibility}
                image={getNoteImage(
                  note.fileData,
                  note.fileMimeType,
                  note.imageUrl,
                )}
                showActions={true}
              />
            </Col>
          ))}
        </Row>
      )}

    </Container>
  );
};

export default YourNotesPage;
