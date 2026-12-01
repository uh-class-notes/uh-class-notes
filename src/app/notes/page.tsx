import { Col, Container, Row } from 'react-bootstrap';
import NoteCard from '@/components/NoteCard';
import { getNoteImage } from '@/lib/noteImage';
import { prisma } from '@/lib/prisma';

const NotesPage = async () => {
  // Retrieve all notes from the database.
  const notes = await prisma.noteData.findMany({
    orderBy: {
      id: 'desc',
    },
  });

  // Retrieve note authors.
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
    },
  });

  const authors = new Map(
    users.map((user) => [user.id, user.email]),
  );

  return (
    <main className="py-4">
      <Container fluid>
        <Row className="pt-4" id="blockbackground">
          <Col className="mx-3">
            <h1>NOTES</h1>
            <p>
              All notes that are public can be searched for here
            </p>
          </Col>
        </Row>

        <Row
          className="p-3 mb-5"
          style={{ backgroundColor: 'rgb(224, 224, 224)' }}
        >
          <p className="form-label">Search for a class</p>

          <input
            type="text"
            placeholder="Class name..."
            className="form-control mb-4"
          />
        </Row>

        <Row className="px-0 g-0">

          {/* Left sidebar */}
          <Col xs={2}>
            <h4 className="pt-2">Sort By:</h4>

            <select className="form-control mb-4">
              <option>Fall 2026</option>
              <option>Spring 2026</option>
              <option>Fall 2025</option>
            </select>

            <input
              type="text"
              placeholder="Search by professor..."
              className="form-control mb-4"
            />

            <input
              type="checkbox"
              className="form-check-input mb-4"
              id="bookmarked"
            />

            <label
              className="form-check-label"
              htmlFor="bookmarked"
            >
              Bookmarked
            </label>
          </Col>

          {/* Right side: note cards */}
          <Col xs={10} className="px-4">
            {notes.length === 0 ? (
              <p className="text-center">
                No notes available.
              </p>
            ) : (
              <Row xs={1} md={2} lg={3} className="g-4">
                {notes.map((note) => (
                  <Col key={note.id}>
                    <NoteCard
                      id={note.id}
                      title={note.title}
                      description={note.textContent ?? ''}
                      author={
                        authors.get(note.userId) ?? 'Unknown'
                      }
                      course={`${note.subjcode} ${note.crsenumb}`}
                      semester={note.semester}
                      image={getNoteImage(
                        note.fileData,
                        note.fileMimeType,
                        note.imageUrl,
                      )}
                      showActions={false}
                    />
                  </Col>
                ))}
              </Row>
            )}
          </Col>

        </Row>
      </Container>
    </main>
  );
};

export default NotesPage;
