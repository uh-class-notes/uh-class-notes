import { Container } from 'react-bootstrap';
import CreateNoteForm from '@/components/CreateNoteForm';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

const Create = async () => {
  await loggedInProtectedPage();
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

  return (
    <Container 
      className="py-5"
    >
      <h1 className="text-center"
        style={{background: 'radial-gradient(ellipse at center, rgb(224, 224, 224) 0%, rgb(224, 224, 224) 50%, rgba(224, 224, 224, 0) 70%)'}}
      >
        Create Note
      </h1>
      <CreateNoteForm classOptions={classOptions} />
    </Container>
  );
};

export default Create;
