import { Col, Container, Row } from 'react-bootstrap';
import NoteCard from '@/components/NoteCard';
import NoteSearch from '@/components/NoteSearch';
import Filter from '@/components/Filter';
import { auth } from '@/lib/auth';
import { getNoteImage } from '@/lib/noteImage';
import { prisma } from '@/lib/prisma';
import { NoteVisibility, Role } from '@prisma/client';
import { formatCourseNumber } from '@/lib/class-format';

type NotesPageProps = {
  searchParams: Promise<{
    course?: string;
    semester?: string;
    professor?: string;
    bookmarked?: string;
  }>;
};

const NotesPage = async ({ searchParams }: NotesPageProps) => {
  const { course, semester, professor, bookmarked } = await searchParams;
  const showBookmarkedOnly = bookmarked === 'true';

  // Course filter
  const courseFilter = course
    ? {
        OR: [
          {
            subjcode: {
              contains: course.split(/\s+/)[0],
              mode: 'insensitive' as const,
            },
            crsenumb: {
              contains:
                course.split(/\s+/)[1] ?? course.split(/\s+/)[0],
              mode: 'insensitive' as const,
            },
          },
          { subjcode: { contains: course, mode: 'insensitive' as const } },
          { crsenumb: { contains: course, mode: 'insensitive' as const } },
        ],
      }
    : {};

  // Semester filter (exact match)
  const semesterFilter = semester ? { semester } : {};

  // Professor filter (case-insensitive substring)
  const professorFilter = professor
    ? { instructor: { contains: professor, mode: 'insensitive' as const } }
    : {};
  
  //Get current user and their votes
  const session = await auth();
  const currentUser = session?.user?.email
    ? await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, role: true },
      })
    : null;
  const isAdmin = currentUser?.role === Role.ADMIN;
  //Filter for bookmarked notes
  const bookmarkFilter =
    showBookmarkedOnly && currentUser
      ? { bookmarks: { some: { userId: currentUser.id } } }
      : {};
  
  const noResults = showBookmarkedOnly && !currentUser;
  // Fetch notes based on filters
  const notes = noResults
    ? []
    : await prisma.noteData.findMany({
        where: {
          ...(isAdmin ? {} : { visibility: NoteVisibility.PUBLIC }),
          ...courseFilter,
          ...semesterFilter,
          ...professorFilter,
          ...bookmarkFilter,
        },
        orderBy: { id: 'desc' },
        include: { _count: { select: { reports: true } } },
      });

  // Distinct semesters for the dropdown, newest first.
  const distinctSemesters = await prisma.noteData.findMany({
    where: isAdmin ? {} : { visibility: NoteVisibility.PUBLIC },
    distinct: ['semester'],
    select: { semester: true },
    orderBy: { semester: 'desc' },
  });
  const semesters = distinctSemesters.map((s) => s.semester);

  const users = await prisma.user.findMany({
    select: { id: true, email: true },
  });
  const authors = new Map(users.map((user) => [user.id, user.email]));

  const noteIds = notes.map((n) => n.id);

  const voteCounts = await prisma.noteVote.groupBy({
    by: ['noteId'],
    where: { noteId: { in: noteIds } },
    _count: { noteId: true },
  });
  const voteCountMap = new Map(
    voteCounts.map((v) => [v.noteId, v._count.noteId]),
  );

  const userVotes = currentUser
    ? await prisma.noteVote.findMany({
        where: { userId: currentUser.id, noteId: { in: noteIds } },
        select: { noteId: true },
      })
    : [];
  const votedNoteIds = new Set(userVotes.map((v) => v.noteId));

  const userBookmarks = currentUser
    ? await prisma.noteBookmark.findMany({
      where: { userId: currentUser.id, noteId: { in: noteIds } },
      select: { noteId: true },
    })
  : [];

  const bookmarkedNoteIds = new Set(userBookmarks.map((b) => b.noteId));

  const userReports = currentUser
    ? await prisma.noteReport.findMany({
        where: { userId: currentUser.id, noteId: { in: noteIds } },
        select: { noteId: true },
      })
    : [];
  const reportedNoteIds = new Set(userReports.map((report) => report.noteId));

  const hasFilters = Boolean(course || semester || professor);

  return (
    <main className="py-4">
      <Container fluid>
        <Row className="pt-4" id="blockbackground">
          <Col className="mx-3">
            <h1>NOTES</h1>
            <p>
              {isAdmin
                ? 'Review and moderate all notes, including private notes.'
                : 'All notes that are public can be searched for here'}
            </p>
          </Col>
        </Row>

        <Row
          className="p-3 mb-5"
          style={{ backgroundColor: 'rgb(224, 224, 224)' }}
        >
          <p className="form-label">Search for a class</p>
          <NoteSearch />
        </Row>

        <Row className="px-0 g-0">
          <Col xs={2}>
            <Filter semesters={semesters} />
          </Col>

          <Col xs={10} className="px-4">
            {notes.length === 0 ? (
              <p className="text-center">
                {hasFilters
                  ? 'No notes match your filters.'
                  : 'No notes available.'}
              </p>
            ) : (
              <Row xs={1} md={2} lg={3} className="g-4">
                {notes.map((note) => (
                  <Col key={note.id}>
                    <NoteCard
                      id={note.id}
                      title={note.title}
                      description={note.textContent ?? ''}
                      author={authors.get(note.userId) ?? 'Unknown'}
                      course={`${note.subjcode} ${formatCourseNumber(note.crsenumb)}`}
                      semester={note.semester}
                      section={note.section}
                      instructor={note.instructor}
                      noteDate={note.noteDate}
                      createdAt={note.createdAt}
                      updatedAt={note.updatedAt}
                      fileName={note.fileName}
                      visibility={isAdmin ? note.visibility : undefined}
                      image={getNoteImage(
                        note.fileData,
                        note.fileMimeType,
                        note.imageUrl,
                      )}
                      showActions={false}
                      showDeleteAction={isAdmin}
                      voteCount={voteCountMap.get(note.id) ?? 0}
                      hasVoted={votedNoteIds.has(note.id)}
                      bookmarked={bookmarkedNoteIds.has(note.id)}
                      reportCount={note._count.reports}
                      hasReported={reportedNoteIds.has(note.id)}
                      showReportCount={isAdmin}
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
