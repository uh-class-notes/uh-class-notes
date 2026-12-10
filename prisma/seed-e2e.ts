import { Role } from '@prisma/client';
import { hash } from 'bcrypt';
import { prisma } from '../src/lib/prisma';

const testPassword = 'changeme';
const testAccounts = [
  { email: 'john@foo.com', role: Role.USER },
  { email: 'admin@foo.com', role: Role.ADMIN },
] as const;

async function seedE2E() {
  const password = await hash(testPassword, 10);
  const users = new Map<string, number>();

  for (const account of testAccounts) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {
        password,
        role: account.role,
        emailVerifiedAt: new Date(),
      },
      create: {
        email: account.email,
        password,
        role: account.role,
        emailVerifiedAt: new Date(),
      },
      select: { id: true },
    });
    users.set(account.email, user.id);
  }

  const term = await prisma.term.upsert({
    where: { code: '209910' },
    update: { year: 2099, semester: '10' },
    create: { code: '209910', year: 2099, semester: '10' },
  });
  const course = await prisma.course.upsert({
    where: { subjcode_crsenumb: { subjcode: 'E2E', crsenumb: '101' } },
    update: {
      name: 'Playwright Test Course',
      subjectName: 'E2E Test Subject',
    },
    create: {
      subjcode: 'E2E',
      crsenumb: '101',
      name: 'Playwright Test Course',
      subjectName: 'E2E Test Subject',
    },
  });
  const offering = await prisma.offering.upsert({
    where: {
      termId_campcode_crn: {
        termId: term.id,
        campcode: 'MAN',
        crn: 'E2E101',
      },
    },
    update: {
      courseId: course.id,
      seqnumb: '001',
      lastName: 'Test Instructor',
    },
    create: {
      termId: term.id,
      courseId: course.id,
      campcode: 'MAN',
      crn: 'E2E101',
      seqnumb: '001',
      lastName: 'Test Instructor',
    },
    select: { id: true },
  });

  await prisma.offering.upsert({
    where: {
      termId_campcode_crn: {
        termId: term.id,
        campcode: 'MAN',
        crn: '99999',
      },
    },
    update: {
      courseId: course.id,
      seqnumb: '001',
      lastName: 'Test Instructor',
    },
    create: {
      termId: term.id,
      campcode: 'MAN',
      crn: '99999',
      courseId: course.id,
      seqnumb: '001',
      lastName: 'Test Instructor',
    },
  });

  await prisma.offeringMeeting.deleteMany({
    where: { offeringId: offering.id },
  });
  await prisma.offeringMeeting.create({
    data: {
      offeringId: offering.id,
      days: [],
      startDate: new Date('2099-01-01T00:00:00.000Z'),
      endDate: new Date('2099-01-03T00:00:00.000Z'),
    },
  });

  const authorId = users.get('john@foo.com');
  if (authorId === undefined)
    throw new Error('E2E author account was not seeded.');

  const existingNote = await prisma.noteData.findFirst({
    where: { userId: authorId, title: 'E2E public note for Playwright' },
    select: { id: true },
  });
  const noteData = {
    title: 'E2E public note for Playwright',
    userId: authorId,
    semester: 'Fall 2099',
    subjcode: 'E2E',
    crsenumb: '101',
    section: '001',
    instructor: 'Test Instructor',
    visibility: 'PUBLIC' as const,
    textContent: 'A deterministic note for Playwright tests.',
  };
  if (existingNote) {
    await prisma.noteData.update({
      where: { id: existingNote.id },
      data: noteData,
    });
  } else {
    await prisma.noteData.create({ data: noteData });
  }

  console.log(
    'Seeded verified Playwright accounts and deterministic class data.',
  );
}

seedE2E()
  .catch((error: unknown) => {
    console.error('Failed to seed Playwright test data.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
