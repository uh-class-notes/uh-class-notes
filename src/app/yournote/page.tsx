import { Col, Container, Row, Button } from 'react-bootstrap';
import { Plus } from 'react-bootstrap-icons';
import NoteCard from '@/components/NoteCard';
import NoteSearch from '@/components/NoteSearch';
import { prisma } from '@/lib/prisma';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { getNoteCardImages } from '@/lib/noteCardImages';
import { formatCourseNumber } from '@/lib/class-format';
import Filter, { NoteSort } from '@/components/Filter';
import { buildNoteFilterWhere, getNoteFilterOptions } from '@/lib/noteFilters';

type YourNotesPageProps = {
  searchParams: Promise<{
    course?: string;
    year?: string;
    semester?: string;
    subjcode?: string;
    crsenumb?: string;
    section?: string;
    sort?: string;
  }>;
};

const YourNotesPage = async ({ searchParams }: YourNotesPageProps) => {
  const { course, year, semester, subjcode, crsenumb, section, sort } =
    await searchParams;
  const sortBy = sort === 'upvotes' ? 'upvotes' : 'time';
  const user = await loggedInProtectedPage();

  const dbUser = await prisma.user.findUniqueOrThrow({
    where: { email: user.email },
  });

  const courseFilter = course
    ? {
        OR: [
          {
            subjcode: {
              contains: course.split(/\s+/)[0],
              mode: 'insensitive' as const,
            },
            crsenumb: {
              contains: course.split(/\s+/)[1] ?? course.split(/\s+/)[0],
              mode: 'insensitive' as const,
            },
          },
          { subjcode: { contains: course, mode: 'insensitive' as const } },
          { crsenumb: { contains: course, mode: 'insensitive' as const } },
        ],
      }
    : {};
  const noteFilterWhere = buildNoteFilterWhere({
    year: year ?? '',
    semester: semester ?? '',
    subjcode: subjcode ?? '',
    crsenumb: crsenumb ?? '',
    section: section ?? '',
  });
  const filterOptions = await getNoteFilterOptions({ userId: dbUser.id });

  const notes = await prisma.noteData.findMany({
    where: {
      userId: dbUser.id,
      ...courseFilter,
      ...noteFilterWhere,
    },
    orderBy:
      sortBy === 'upvotes'
        ? [
            { votes: { _count: 'desc' } },
            { createdAt: 'desc' },
            { id: 'desc' },
          ]
        : [{ createdAt: 'desc' }, { id: 'desc' }],
    omit: { fileData: true, previewData: true },
  });
  const noteImages = await getNoteCardImages(
    notes.map((note) => ({
      id: note.id,
      fileMimeType: note.fileMimeType,
      imageUrl: note.imageUrl,
    })),
  );
  const noteIds = notes.map((note) => note.id);
  const [voteCounts, userVotes] = await Promise.all([
    prisma.noteVote.groupBy({
      by: ['noteId'],
      where: { noteId: { in: noteIds } },
      _count: { noteId: true },
    }),
    prisma.noteVote.findMany({
      where: { userId: dbUser.id, noteId: { in: noteIds } },
      select: { noteId: true },
    }),
  ]);
  const voteCountByNoteId = new Map(
    voteCounts.map((vote) => [vote.noteId, vote._count.noteId]),
  );
  const votedNoteIds = new Set(userVotes.map((vote) => vote.noteId));

  const hasFilters = Boolean(
    course || year || semester || subjcode || crsenumb || section,
  );

  return (
    <Container fluid className="py-5">
      <Row className="pt-4" id="blockbackground">
        <Col className="mx-3">
          <h1>YOUR NOTES</h1>
          <p>View all the notes you have created here</p>
        </Col>
      </Row>
      <Row className="p-3 mb-2" style={{ backgroundColor: 'rgb(224, 224, 224)' }}>
        <Col md={8}>
          <p className="form-label">Search for a class</p>
          <NoteSearch />
        </Col>
        <Col className="justify-content-end d-flex align-items-center">
          <Button href="/create" variant="green">
            Create <Plus size={20} className="mb-1" />
          </Button>
        </Col>
      </Row>

      <Row className="mb-4">
        <Col>
          <Filter options={filterOptions} horizontal />
        </Col>
      </Row>

      <Row>
        <Col>
          <NoteSort />
        </Col>
      </Row>

      {notes.length === 0 ? (
        <div className="text-center py-5">
          <h4>
            {hasFilters
              ? 'No notes match your filters.'
              : 'You have not created any notes yet.'}
          </h4>
          {!hasFilters && <p>Create your first note to get started.</p>}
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
                image={noteImages.get(note.id) ?? null}
                showActions={true}
                voteCount={voteCountByNoteId.get(note.id) ?? 0}
                hasVoted={votedNoteIds.has(note.id)}
              />
            </Col>
          ))}
        </Row>
      )}
    </Container>
  );
};

export default YourNotesPage;
