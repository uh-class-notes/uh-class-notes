import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Container, Table } from 'react-bootstrap';
import RemoveClassForm from '@/components/RemoveClassForm';
import { formatCourseNumber, formatSectionNumber } from '@/lib/class-format';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

const ClassesPage = async () => {
  const currentUser = await loggedInProtectedPage();
  const user = await prisma.user.findUnique({
    where: { email: currentUser.email },
    select: { id: true },
  });

  if (!user) {
    redirect('/auth/signin');
  }

  const classes = await prisma.savedClass.findMany({
    where: { userId: user.id },
    include: { offering: { include: { course: true } } },
    orderBy: { id: 'desc' },
  });

  return (
    <main>
      <Container className="py-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h1 className="mb-0">My Classes</h1>
          <Link className="btn btn-green" href="/classes/add">
            Add Class
          </Link>
        </div>
        {classes.length > 0 ? (
          <Table bordered hover responsive striped>
            <thead>
              <tr>
                <th>Campus</th>
                <th>Subject</th>
                <th>Course Number</th>
                <th>CRN</th>
                <th>Section</th>
                <th>Instructor</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classes.map(({ id, offering }) => (
                <tr key={id}>
                  <td>{offering.campcode}</td>
                  <td>
                    {offering.course.subjectName} ({offering.course.subjcode})
                  </td>
                  <td>{formatCourseNumber(offering.course.crsenumb)}</td>
                  <td>{offering.crn}</td>
                  <td>{formatSectionNumber(offering.seqnumb)}</td>
                  <td>{offering.lastName ?? 'Not listed'}</td>
                  <td>
                    <RemoveClassForm id={id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p>
            You have not added any classes yet.{' '}
            <Link className="btn btn-green btn-sm ms-1" href="/classes/add">
              Search the catalog
            </Link>
          </p>
        )}
      </Container>
    </main>
  );
};

export default ClassesPage;
