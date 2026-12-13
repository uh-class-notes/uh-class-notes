import { Container } from 'react-bootstrap';
import { notFound, redirect } from 'next/navigation';
import EditNoteForm from '@/components/EditNoteForm';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const EditNotePage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const noteId = Number(id);

  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    notFound();
  }

  const session = await auth();
  if (!session?.user?.email) {
    redirect('/auth/signin');
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) {
    redirect('/auth/signin');
  }

  const note = await prisma.noteData.findFirst({
    where: {
      id: noteId,
      userId: user.id,
    },
    select: {
      id: true,
      title: true,
      semester: true,
      subjcode: true,
      crsenumb: true,
      section: true,
      instructor: true,
      noteDate: true,
      visibility: true,
      fileName: true,
      textContent: true,
    },
  });

  if (!note) {
    notFound();
  }

  const offerings = await prisma.offering.findMany({
    include: {
      course: true,
      term: true,
      meetings: {
        select: { days: true, startDate: true, endDate: true },
      },
    },
    orderBy: [
      { term: { year: 'asc' } },
      { term: { semester: 'asc' } },
      { course: { subjcode: 'asc' } },
      { course: { crsenumb: 'asc' } },
      { seqnumb: 'asc' },
    ],
  });
  const classOptions = offerings.map((offering) => ({
    subjcode: offering.course.subjcode,
    crsenumb: offering.course.crsenumb,
    seqnumb: offering.seqnumb,
    lastName: offering.lastName,
    subjectName: offering.course.subjectName,
    courseName: offering.course.name,
    termCode: offering.term.code,
    year: offering.term.year,
    semesterCode: offering.term.semester,
    meetings: offering.meetings.map((meeting) => ({
      days: meeting.days,
      startDate: meeting.startDate?.toISOString().slice(0, 10) ?? null,
      endDate: meeting.endDate?.toISOString().slice(0, 10) ?? null,
    })),
  }));
  const noteDate = note.noteDate?.toISOString().slice(0, 10) ?? null;

  return (
    <main className="container py-5">
      <h1 className="text-center mb-4">Edit Note</h1>
      <Container>
        <EditNoteForm
          classOptions={classOptions}
          note={{ ...note, noteDate }}
        />
      </Container>
    </main>
  );
};

export default EditNotePage;
