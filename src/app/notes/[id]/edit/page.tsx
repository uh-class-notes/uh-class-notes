import { Container } from 'react-bootstrap';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import EditNoteForm from '@/components/EditNoteForm';

const EditNotePage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;

  const session = await auth();

  if (!session?.user?.email) {
    redirect('/auth/signin');
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: {
      email: session.user.email,
    },
  });

  const note = await prisma.noteData.findFirst({
    where: {
      id: Number(id),
      userId: user.id,
    },
  });

  if (!note) {
    notFound();
  }

  return (
    <main>
      <Container className="py-4">
        <h1 className="mb-4">Edit Note</h1>
        <EditNoteForm note={note} />
      </Container>
    </main>
  );
};

export default EditNotePage;
