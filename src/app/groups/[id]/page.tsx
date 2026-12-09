import { notFound, redirect } from 'next/navigation';
import {
  Container,
  Row,
  Col,
  Button,
  ListGroup,
  ListGroupItem,
} from 'react-bootstrap';
import { PersonPlus } from 'react-bootstrap-icons';
import { NoteVisibility } from '@prisma/client';
import NoteCard from '@/components/NoteCard';
import { formatCourseNumber } from '@/lib/class-format';
import { inviteToGroup } from '@/lib/groupActions';
import { getNoteImage } from '@/lib/noteImage';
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
    },
  });
  if (!group) notFound();

  const notes = await prisma.noteData.findMany({
    where: {
      userId: { in: group.members.map((member) => member.userId) },
      OR: [
        { visibility: NoteVisibility.PUBLIC },
        { userId: user.id },
      ],
    },
    include: {
      user: { select: { email: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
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
            <form action={inviteToGroup}>
              <input type="hidden" name="groupId" value={group.id} />
              <div className="mb-3">
                <label className="form-label" htmlFor={`invite-${group.id}`}>
                  Email
                </label>
                <input
                  id={`invite-${group.id}`}
                  className="form-control"
                  name="email"
                  type="email"
                  placeholder="person@example.com"
                  required
                />
              </div>
              <Button type="submit" variant="primary">
                Invite
              </Button>
            </form>
          </Col>
        </Row>

        <section>
          <h2 className="mb-3">Group Notes</h2>
          {notes.length === 0 ? (
            <p>No public notes from group members yet.</p>
          ) : (
            <Row xs={1} md={2} lg={3} className="g-4">
              {notes.map((note) => (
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
                    image={getNoteImage(
                      note.fileData,
                      note.fileMimeType,
                      note.imageUrl,
                    )}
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
