import Link from 'next/link';
import { Col, Container, Row } from 'react-bootstrap';
import NoteCard from '@/components/NoteCard';
import NoteSearch from '@/components/NoteSearch';
import Filter, { NoteSort } from '@/components/Filter';
import { auth } from '@/lib/auth';
import { getNoteCardImages } from '@/lib/noteCardImages';
import { prisma } from '@/lib/prisma';
import { NoteVisibility, Role } from '@prisma/client';
import { formatCourseNumber } from '@/lib/class-format';
import {
  getNoteClassFilterValue,
  parseNoteClassFilters,
  type SavedNoteClassFilter,
} from '@/lib/noteClassFilters';
import {
  buildNoteFilterWhere,
  getRegisteredClassSections,
  getNoteFilterOptions,
} from '@/lib/noteFilters';

type NotesPageProps = {
  searchParams: Promise<{
    course?: string;
    search?: string;
    year?: string;
    semester?: string;
    subjcode?: string;
    crsenumb?: string;
    section?: string;
    classView?: string;
    professor?: string;
    bookmarked?: string;
    classes?: string | string[];
    hiddenClasses?: string | string[];
    sort?: string;
  }>;
};

const NotesPage = async ({ searchParams }: NotesPageProps) => {
  const {
    course,
    search,
    year,
    semester,
    subjcode,
    crsenumb,
    section,
    classView: requestedClassView,
    professor,
    bookmarked,
    classes,
    hiddenClasses,
    sort: requestedSort,
  } = await searchParams;
  const classView = requestedClassView === 'saved' ? 'saved' : 'search';
  const sortBy = requestedSort === 'upvotes' ? 'upvotes' : 'time';
  const showBookmarkedOnly = bookmarked === 'true';
  const addedClasses = parseNoteClassFilters(
    classes === undefined ? [] : Array.isArray(classes) ? classes : [classes],
  );
  const hiddenClassValues = new Set(
    parseNoteClassFilters(
      hiddenClasses === undefined
        ? []
        : Array.isArray(hiddenClasses)
          ? hiddenClasses
          : [hiddenClasses],
    ).map(getNoteClassFilterValue),
  );
  const session = await auth();
  const currentUser = session?.user?.email
    ? await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, role: true },
      })
    : null;
  const persistedSavedClasses = currentUser
    ? await prisma.savedNoteClass.findMany({
        where: { userId: currentUser.id },
        orderBy: { id: 'desc' },
      })
    : [];
  const savedClassOptions: SavedNoteClassFilter[] = persistedSavedClasses.map(
    (savedClass) => ({
      id: savedClass.id,
      year: String(savedClass.year),
      semester: savedClass.semester,
      subjcode: savedClass.subjcode,
      crsenumb: savedClass.crsenumb,
      section: savedClass.section,
      showInNotes: savedClass.showInNotes,
    }),
  );
  const savedClassCount = currentUser
    ? savedClassOptions.length
    : addedClasses.length;
  const selectedClasses = currentUser
    ? savedClassOptions
        .filter((savedClass) => savedClass.showInNotes)
        .map((savedClass) => ({
          year: savedClass.year,
          semester: savedClass.semester,
          subjcode: savedClass.subjcode,
          crsenumb: savedClass.crsenumb,
          section: savedClass.section,
        }))
    : addedClasses.filter(
        (noteClass) =>
          !hiddenClassValues.has(getNoteClassFilterValue(noteClass)),
      );

  // Course filter
  const courseFilter =
    course && classView === 'search'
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

  const noteFilterWhere =
    classView === 'search'
      ? buildNoteFilterWhere({
          year: year ?? '',
          semester: semester ?? '',
          subjcode: subjcode ?? '',
          crsenumb: crsenumb ?? '',
          section: section ?? '',
        })
      : {};

  // Professor filter (case-insensitive substring)
  const professorFilter = professor
    ? { instructor: { contains: professor, mode: 'insensitive' as const } }
    : {};

  const searchTerms = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  const firstSearchTerm = searchTerms[0];
  const secondSearchTerm = searchTerms[1] ?? firstSearchTerm;
  const normalizedSearch = searchTerms.join(' ');
  const combinedSearchFilter = firstSearchTerm
    ? {
        OR: [
          {
            subjcode: {
              contains: firstSearchTerm,
              mode: 'insensitive' as const,
            },
            crsenumb: {
              contains: secondSearchTerm,
              mode: 'insensitive' as const,
            },
          },
          {
            subjcode: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
          {
            crsenumb: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
          {
            instructor: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
        ],
      }
    : {};

  const selectedClassFilter =
    classView === 'saved' && selectedClasses.length > 0
      ? {
          OR: selectedClasses.map(
            ({ year, semester, subjcode, crsenumb, section }) => ({
              semester: `${semester} ${year}`,
              subjcode,
              crsenumb,
              section,
            }),
          ),
        }
      : {};

  const isAdmin = currentUser?.role === Role.ADMIN;
  const visibilityFilter = isAdmin ? {} : { visibility: NoteVisibility.PUBLIC };
  const [filterOptions, registeredClassSections] = await Promise.all([
    getNoteFilterOptions(visibilityFilter),
    getRegisteredClassSections(visibilityFilter),
  ]);
  const classFilterOptions = { ...filterOptions, registeredClassSections };
  //Filter for bookmarked notes
  const bookmarkFilter =
    showBookmarkedOnly && currentUser
      ? { bookmarks: { some: { userId: currentUser.id } } }
      : {};

  const noResults =
    (showBookmarkedOnly && !currentUser) ||
    (classView === 'saved' && selectedClasses.length === 0);
  // Fetch notes based on filters
  const notes = noResults
    ? []
    : await prisma.noteData.findMany({
        where: {
          ...(isAdmin ? {} : { visibility: NoteVisibility.PUBLIC }),
          AND: [
            courseFilter,
            noteFilterWhere,
            selectedClassFilter,
            combinedSearchFilter,
            professorFilter,
            bookmarkFilter,
          ],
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
        include: { _count: { select: { reports: true } } },
      });

  const noteImages = await getNoteCardImages(
    notes.map((note) => ({
      id: note.id,
      fileMimeType: note.fileMimeType,
      imageUrl: note.imageUrl,
    })),
  );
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

  const hasFilters = Boolean(
    professor ||
    search ||
    (classView === 'saved'
      ? selectedClasses.length > 0
      : course || year || semester || subjcode || crsenumb || section),
  );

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
          className="p-3 mb-4"
          style={{ backgroundColor: 'rgb(224, 224, 224)' }}
        >
          <Col>
            <NoteSearch combined />
          </Col>
        </Row>

        <Row className="px-0 g-0">
          <Col xs={12} lg={3}>
            <div
              className="position-sticky"
              style={{ top: '1rem', maxHeight: 'calc(100vh - 2rem)', overflowY: 'auto' }}
            >
              <Filter
                options={classFilterOptions}
                classSelection
                savedClasses={savedClassOptions}
                isAuthenticated={Boolean(currentUser)}
              />
            </div>
          </Col>

          <Col xs={12} lg={9} className="px-4">
            <NoteSort count={notes.length} />
            {notes.length === 0 ? (
              <div className="border rounded bg-white p-4 text-center">
                <h2 className="h5">No notes found</h2>
                <p className="text-muted mb-3">
                  {classView === 'saved' && selectedClasses.length === 0
                    ? savedClassCount > 0
                      ? 'Select at least one saved class to display notes.'
                      : 'No saved classes yet. Add a class to display its notes.'
                    : classView === 'saved' && selectedClasses.length > 0
                      ? 'No notes were found for the selected classes.'
                      : hasFilters
                        ? 'No notes match your current search and filters.'
                        : 'There are no notes available yet.'}
                </p>
                {(hasFilters ||
                  showBookmarkedOnly ||
                  classView === 'saved') && (
                  <Link href="/notes" className="btn btn-primary">
                    Clear filters
                  </Link>
                )}
              </div>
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
                      image={noteImages.get(note.id) ?? null}
                      showActions={false}
                      showDeleteAction={isAdmin}
                      canInteract={Boolean(currentUser)}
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
