import { Col, Container, Row, Button } from 'react-bootstrap';
import Link from 'next/link';
import NoteCard from '@/components/NoteCard';
import { prisma } from '@/lib/prisma';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { getNoteImage } from '@/lib/noteImage';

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
    <Container className="py-5">

      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1>Your Notes</h1>

        <Link href="/create">
          <Button variant="primary">
            Create Note
          </Button>
        </Link>
      </div>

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
                course={`${note.subjcode} ${note.crsenumb}`}
                semester={note.semester}
                image={getNoteImage(
                  note.imageData,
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
