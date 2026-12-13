import { Col, Container, Row } from 'react-bootstrap';
import NoteCard from '@/components/NoteCard';
import { adminProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';
import { getNoteCardImages } from '@/lib/noteCardImages';
import { formatCourseNumber } from '@/lib/class-format';

const AdminPage = async () => {
  const admin = await adminProtectedPage();
  const currentUser = await prisma.user.findUnique({
    where: { email: admin.email },
    select: { id: true },
  });
  const reportedNotes = await prisma.noteData.findMany({
    where: { reports: { some: {} } },
    include: {
      user: { select: { email: true } },
      _count: { select: { reports: true } },
    },
    orderBy: [{ reports: { _count: 'desc' } }, { id: 'desc' }],
    omit: { fileData: true, previewData: true },
  });
  const noteImages = await getNoteCardImages(
    reportedNotes.map((note) => ({
      id: note.id,
      fileMimeType: note.fileMimeType,
      imageUrl: note.imageUrl,
    })),
  );
  const currentUserReports = currentUser
    ? await prisma.noteReport.findMany({
        where: {
          userId: currentUser.id,
          noteId: { in: reportedNotes.map((note) => note.id) },
        },
        select: { noteId: true },
      })
    : [];
  const reportedNoteIds = new Set(
    currentUserReports.map((report) => report.noteId),
  );

  return (
    <main>
      <Container className="py-4">
        <h1>Admin Dashboard</h1>
        <p>Review and moderate reported notes.</p>

        <Row className="g-3">
          <Col md={4}>
            <div className="card h-100">
              <div className="card-body">
                <h2 className="card-title h5">Users</h2>
                <p className="card-text">Manage user accounts and roles.</p>
              </div>
            </div>
          </Col>
          <Col md={4}>
            <div className="card h-100">
              <div className="card-body">
                <h2 className="card-title h5">Notes</h2>
                <p className="card-text">{reportedNotes.length} notes reported</p>
              </div>
            </div>
          </Col>
          <Col md={4}>
            <div className="card h-100">
              <div className="card-body">
                <h2 className="card-title h5">Classes</h2>
                <p className="card-text">Manage the class catalog.</p>
              </div>
            </div>
          </Col>
        </Row>

        <section className="mt-4">
          <h2 className="h4">Reported notes</h2>
          {reportedNotes.length === 0 ? (
            <p>No notes have been reported.</p>
          ) : (
            <Row xs={1} md={2} lg={3} className="g-4">
              {reportedNotes.map((note) => (
                <Col key={note.id}>
                  <NoteCard
                    id={note.id}
                    title={note.title}
                    description={note.textContent ?? ''}
                    author={note.user.email}
                    course={`${note.subjcode} ${formatCourseNumber(note.crsenumb)}`}
                    semester={note.semester}
                    section={note.section}
                    instructor={note.instructor}
                    noteDate={note.noteDate}
                    createdAt={note.createdAt}
                    updatedAt={note.updatedAt}
                    fileName={note.fileName}
                    visibility={note.visibility}
                    image={noteImages.get(note.id) ?? null}
                    showActions={false}
                    showDeleteAction
                    reportCount={note._count.reports}
                    hasReported={reportedNoteIds.has(note.id)}
                    showReportCount
                  />
                </Col>
              ))}
            </Row>
          )}
        </section>
      </Container>
    </main>
  );
};

export default AdminPage;
