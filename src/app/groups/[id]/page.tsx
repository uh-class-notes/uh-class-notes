import { notFound, redirect } from 'next/navigation';
import {
  Container,
  Row,
  Col,
  ListGroup,
  ListGroupItem,
} from 'react-bootstrap';
import { PersonPlus } from 'react-bootstrap-icons';
import GroupInviteForm from '@/components/GroupInviteForm';
import GroupNotesSelector from '@/components/GroupNotesSelector';
import NoteCard from '@/components/NoteCard';
import { formatCourseNumber } from '@/lib/class-format';
import { getNoteCardImages } from '@/lib/noteCardImages';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

type GroupViewProps = {
  params: Promise<{ id: string }>;
};

const GroupViewPage = async ({ params }: GroupViewProps) => {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isSafeInteger(id) || id < 1) notFound();

  const sessionUser = await loggedInProtectedPage();
  const user = await prisma.user.findUnique({
    where: { email: sessionUser.email },
    select: { id: true },
  });
  if (!user) redirect('/auth/signin');

  const membership = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId: user.id } },
  });
  if (!membership) notFound();

  const group = await prisma.studyGroup.findUnique({
    where: { id },
    include: {
      members: {
        include: { user: { select: { id: true, email: true } } },
        orderBy: { joinedAt: 'asc' },
      },
      sharedNotes: {
        include: {
          note: {
            omit: { fileData: true, previewData: true },
            include: { user: { select: { email: true } } },
          },
          addedBy: { select: { id: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  if (!group) notFound();
  const noteImages = await getNoteCardImages(
    group.sharedNotes.map(({ note }) => ({
      id: note.id,
      fileMimeType: note.fileMimeType,
      imageUrl: note.imageUrl,
    })),
  );

  const availableNotes = await prisma.noteData.findMany({
    where: {
      userId: user.id,
      id: { notIn: group.sharedNotes.map(({ noteId }) => noteId) },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      title: true,
      subjcode: true,
      crsenumb: true,
      semester: true,
      visibility: true,
    },
  });

  return (
    <main className="py-4">
      <Container fluid>
        <Row className="pt-4" id="blockbackground">
          <Col className="mx-3">
            <h1>{group.name}</h1>
            <p>{group.description || 'No description'}</p>
          </Col>
        </Row>

        <Row className="p-3 mb-4" style={{ backgroundColor: 'rgb(224, 224, 224)' }}>
          <Col md={8}>
            <h4 className="mb-3">Group Members</h4>
            <ListGroup>
              {group.members.map((member) => (
                <ListGroupItem
                  key={member.id}
                  className="d-flex justify-content-between"
                >
                  <span>{member.user.email}</span>
                  <span className="text-muted">{member.role.toLowerCase()}</span>
                </ListGroupItem>
              ))}
            </ListGroup>
          </Col>
          <Col md={4}>
            <h4 className="mb-3">
              Invite <PersonPlus className="ms-1" />
            </h4>
            <GroupInviteForm groupId={group.id} />
          </Col>
        </Row>

        <GroupNotesSelector
          groupId={group.id}
          currentUserId={user.id}
          isGroupOwner={group.ownerId === user.id}
          availableNotes={availableNotes}
          sharedNotes={group.sharedNotes.map(({ note, addedBy }) => ({
            id: note.id,
            title: note.title,
            subjcode: note.subjcode,
            crsenumb: note.crsenumb,
            semester: note.semester,
            visibility: note.visibility,
            addedById: addedBy.id,
            addedByEmail: addedBy.email,
          }))}
        />

        <section>
          <h2 className="mb-3" id="group-notes-heading">Group Notes</h2>
          {group.sharedNotes.length === 0 ? (
            <p>No notes have been added to this group yet.</p>
          ) : (
            <Row xs={1} md={2} lg={3} className="g-4" id="group-notes-list">
              {group.sharedNotes.map(({ note }) => (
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
                    showDeleteAction={false}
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

export default GroupViewPage;
