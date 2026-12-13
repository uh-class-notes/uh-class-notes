import { createHash, randomBytes } from 'node:crypto';
import { compare } from 'bcrypt';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { prisma } from '../src/lib/prisma';
import { formatCourseNumber } from '../src/lib/class-format';
import {
  formatDatabaseDate,
  getAllowedClassDates,
} from '../src/lib/class-schedule';

const userEmail = process.env.E2E_USER_EMAIL ?? 'john@foo.com';
const userPassword = process.env.E2E_USER_PASSWORD ?? 'changeme';
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@foo.com';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? 'changeme';
const testRunId = randomBytes(8).toString('hex');

function temporaryEmail(domain = 'example.com') {
  return `playwright-${testRunId}-${randomBytes(8).toString('hex')}@${domain}`;
}

async function createTemporaryUser(upvoteCredits = 0) {
  const templateUser = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { password: true },
  });
  if (!templateUser) return null;

  return prisma.user.create({
    data: {
      email: temporaryEmail(),
      password: templateUser.password,
      emailVerifiedAt: new Date(),
      upvoteCredits,
    },
    select: { id: true, email: true },
  });
}

test.afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: `playwright-${testRunId}-` } },
  });
  await prisma.$disconnect();
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/auth/signin');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: 'Signin' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('signed-in user can open account and protected workspaces', async ({
  page,
}) => {
  await signIn(page, userEmail, userPassword);

  await page.goto('/account');
  await expect(
    page.getByRole('heading', { name: 'Leaderboard' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Redeem your upvotes' }),
  ).toBeVisible();
  await expect(page.getByText('Total upvotes received')).toBeVisible();
  const rewardStatuses = await page.evaluate(async () => {
    const rewards = await fetch('/api/rewards');
    const invalidReward = await fetch('/api/rewards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardId: 'not-a-reward' }),
    });
    return [rewards.status, invalidReward.status];
  });
  expect(rewardStatuses).toEqual([200, 404]);

  await page.goto('/classes');
  await expect(page.getByRole('heading', { name: 'My Classes' })).toBeVisible();

  await page.goto('/classes/add');
  await expect(page.getByRole('heading', { name: 'Add Class' })).toBeVisible();
  await expect(page.getByLabel('Campus')).toBeVisible();

  await page.goto('/create');
  await expect(
    page.getByRole('heading', { name: 'Create Note' }),
  ).toBeVisible();
  await expect(page.getByLabel('Title')).toBeVisible();
  await expect(page.getByLabel('Search for a course')).toBeVisible();

  await page.goto('/yournote');
  await expect(page.getByRole('heading', { name: 'YOUR NOTES' })).toBeVisible();

  await page.goto('/groups');
  await expect(
    page.getByRole('heading', { name: 'GROUPS', exact: true }),
  ).toBeVisible();
});

test('signed-in user can add and remove a catalog class', async ({ page }) => {
  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const offering = await prisma.offering.findFirst({
    where: { savedBy: { none: { userId: user!.id } } },
    include: { course: true },
    orderBy: { id: 'asc' },
  });
  if (!offering) {
    await prisma.user.delete({ where: { id: user!.id } });
    test.skip(true, 'No unsaved class offering is available.');
  }

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/classes/add');
    await page.getByLabel('Campus').selectOption(offering!.campcode);
    await page
      .getByLabel('Subject Code')
      .selectOption(offering!.course.subjcode);
    await page
      .getByLabel('Course Number')
      .selectOption(formatCourseNumber(offering!.course.crsenumb));

    const offeringRow = page.getByRole('row').filter({
      hasText: offering!.crn,
    });
    await expect(
      offeringRow.getByRole('button', { name: 'Add to My Classes' }),
    ).toBeVisible();
    await offeringRow
      .getByRole('button', { name: 'Add to My Classes' })
      .click();

    await expect(page).toHaveURL(/\/classes$/);
    const savedClassRow = page.getByRole('row').filter({
      hasText: offering!.crn,
    });
    await expect(
      savedClassRow.getByRole('button', { name: 'Remove' }),
    ).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await savedClassRow.getByRole('button', { name: 'Remove' }).click();
    await expect(
      page.getByRole('row').filter({ hasText: offering!.crn }),
    ).toHaveCount(0);
  } finally {
    await prisma.savedClass.deleteMany({
      where: { userId: user!.id, offeringId: offering!.id },
    });
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('signed-in user can create a group', async ({ page }) => {
  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const groupName = `Playwright group ${Date.now()}`;

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/groups');
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Create Group', exact: true })
      .click();
    await page.getByLabel('Group Name').fill(groupName);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Create Group', exact: true })
      .click();

    await expect(page.getByRole('link', { name: groupName })).toBeVisible();
  } finally {
    await prisma.studyGroup.deleteMany({
      where: { ownerId: user!.id, name: groupName },
    });
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('group detail page can send an invitation', async ({ page }) => {
  const owner = await createTemporaryUser();
  const admin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { email: true },
  });
  test.skip(!owner || !admin, 'Seeded user and admin accounts are required.');
  const invitee = await prisma.user.findFirst({
    where: { email: { not: owner!.email } },
    select: { email: true },
  });
  test.skip(
    !invitee,
    'A second user is required to exercise group invitations.',
  );

  const group = await prisma.studyGroup.create({
    data: {
      name: `Playwright invite group ${Date.now()}`,
      ownerId: owner!.id,
      members: { create: { userId: owner!.id, role: 'OWNER' } },
    },
  });

  try {
    await signIn(page, owner!.email, userPassword);
    await page.goto(`/groups/${group.id}`);

    await expect(page.getByRole('heading', { name: group.name })).toBeVisible();
    await page.getByLabel('Email').fill(invitee!.email);
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Invitation sent.');
  } finally {
    await prisma.studyGroup.delete({ where: { id: group.id } });
    await prisma.user.delete({ where: { id: owner!.id } });
  }
});

test('invitee can decline a pending group invitation', async ({ page }) => {
  const inviter = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  test.skip(!inviter, 'The seeded admin account is required.');
  const invitee = await createTemporaryUser();
  test.skip(!invitee, `Seeded test user ${userEmail} is not available.`);

  const groupName = `Playwright declined invite ${Date.now()}`;
  const group = await prisma.studyGroup.create({
    data: {
      name: groupName,
      ownerId: inviter!.id,
      members: { create: { userId: inviter!.id, role: 'OWNER' } },
      invites: {
        create: { inviterId: inviter!.id, inviteeId: invitee!.id },
      },
    },
  });

  try {
    await signIn(page, invitee!.email, userPassword);
    await page.goto('/groups');
    await page.getByRole('button', { name: /Invites/ }).click();
    const invitation = page
      .getByRole('dialog')
      .locator('div.border.rounded')
      .filter({ hasText: groupName });
    await expect(invitation).toBeVisible();
    await invitation.getByRole('button', { name: 'Decline' }).click();

    await expect(invitation).toHaveCount(0);
    await expect(
      prisma.studyGroupInvite.findFirst({
        where: { groupId: group.id, inviteeId: invitee!.id },
        select: { status: true },
      }),
    ).resolves.toMatchObject({ status: 'DECLINED' });
  } finally {
    await prisma.studyGroup.delete({ where: { id: group.id } });
    await prisma.user.delete({ where: { id: invitee!.id } });
  }
});

test('invitee can accept a pending group invitation', async ({ page }) => {
  const inviter = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  test.skip(!inviter, 'The seeded admin account is required.');
  const invitee = await createTemporaryUser();
  test.skip(!invitee, `Seeded test user ${userEmail} is not available.`);

  const groupName = `Playwright accepted invite ${Date.now()}`;
  const group = await prisma.studyGroup.create({
    data: {
      name: groupName,
      ownerId: inviter!.id,
      members: { create: { userId: inviter!.id, role: 'OWNER' } },
      invites: {
        create: { inviterId: inviter!.id, inviteeId: invitee!.id },
      },
    },
  });

  try {
    await signIn(page, invitee!.email, userPassword);
    await page.goto('/groups');
    await page.getByRole('button', { name: /Invites/ }).click();
    const invitation = page
      .getByRole('dialog')
      .locator('div.border.rounded')
      .filter({ hasText: groupName });
    await expect(invitation).toBeVisible();
    await invitation.getByRole('button', { name: 'Accept' }).click();
    await expect(page.getByRole('link', { name: groupName })).toBeVisible();
  } finally {
    await prisma.studyGroup.delete({ where: { id: group.id } });
    await prisma.user.delete({ where: { id: invitee!.id } });
  }
});

test('a valid note can be viewed and opened for editing', async ({ page }) => {
  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const title = `Playwright note ${Date.now()}`;
  const note = await prisma.noteData.create({
    data: {
      title,
      userId: user!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      section: '001',
      visibility: 'PRIVATE',
      textContent: 'Temporary note fixture for page coverage.',
    },
  });

  try {
    await signIn(page, userEmail, userPassword);

    await page.goto(`/notes/${note.id}`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(
      page.getByText('Temporary note fixture for page coverage.'),
    ).toBeVisible();

    await page.goto(`/notes/${note.id}/edit`);
    await expect(
      page.getByRole('heading', { name: 'Edit Note' }),
    ).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveValue(title);
    await expect(page.getByLabel('Note Text')).toHaveValue(
      'Temporary note fixture for page coverage.',
    );
  } finally {
    await prisma.noteData.delete({ where: { id: note.id } });
  }
});

test('PDF cards show a static preview without loading the PDF', async ({
  page,
}) => {
  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const title = `Playwright PDF note ${Date.now()}`;
  const note = await prisma.noteData.create({
    data: {
      title,
      userId: user!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      visibility: 'PRIVATE',
      fileName: 'preview.pdf',
      fileMimeType: 'application/pdf',
      fileData: Buffer.from('%PDF-1.4\n%%EOF'),
      previewData: Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
    },
  });

  try {
    await signIn(page, userEmail, userPassword);
    const pdfFilePath = `/api/notes/${note.id}/file`;
    const pdfRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === pdfFilePath) {
        pdfRequests.push(request.url());
      }
    });
    const previewResponsePromise = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/notes/${note.id}/preview`,
    );

    await page.goto('/yournote');
    const card = page.locator('article').filter({ hasText: title });
    await expect(card).toBeVisible();
    const preview = card.getByRole('img', { name: `${title} PDF preview` });
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute(
      'src',
      `/api/notes/${note.id}/preview`,
    );
    await preview.scrollIntoViewIfNeeded();
    const previewResponse = await previewResponsePromise;
    expect(previewResponse.status()).toBe(200);
    expect(previewResponse.headers()['content-type']).toBe('image/png');
    expect(pdfRequests).toHaveLength(0);

    await page.goto(`/notes/${note.id}`);
    await expect(page.locator(`iframe[title="${title} PDF"]`)).toBeVisible();
    const noteCard = page.locator('main > .card');
    const cardSizeBefore = await noteCard.boundingBox();
    await page.getByRole('button', { name: 'View note full page' }).click();
    const fullPageView = page.getByRole('dialog', {
      name: `${title} PDF full-page view`,
    });
    await expect(fullPageView).toBeVisible();
    const overlayBox = await fullPageView.boundingBox();
    const viewport = page.viewportSize();
    expect(overlayBox).toMatchObject({
      x: 0,
      y: 0,
      width: viewport?.width,
      height: viewport?.height,
    });
    const cardSizeDuring = await noteCard.boundingBox();
    expect(cardSizeDuring?.width).toBe(cardSizeBefore?.width);
    expect(cardSizeDuring?.height).toBeCloseTo(cardSizeBefore?.height ?? 0, 1);
    await page.keyboard.press('Escape');
    await expect(fullPageView).toHaveCount(0);
    expect(pdfRequests).toHaveLength(1);
  } finally {
    await prisma.noteData.delete({ where: { id: note.id } });
  }
});

test('image notes can expand without changing the note card size', async ({
  page,
}) => {
  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const title = `Playwright image note ${Date.now()}`;
  const note = await prisma.noteData.create({
    data: {
      title,
      userId: user!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      visibility: 'PRIVATE',
      fileName: 'preview.gif',
      fileMimeType: 'image/gif',
      fileData: Buffer.from(
        'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
        'base64',
      ),
    },
  });

  try {
    await signIn(page, userEmail, userPassword);
    await page.goto(`/notes/${note.id}`);
    await expect(
      page.getByRole('img', { name: `${title} image` }),
    ).toBeVisible();
    const noteCard = page.locator('main > .card');
    const cardSizeBefore = await noteCard.boundingBox();

    await page.getByRole('button', { name: 'View note full page' }).click();
    const fullPageView = page.getByRole('dialog', {
      name: `${title} image full-page view`,
    });
    await expect(fullPageView).toBeVisible();
    const overlayBox = await fullPageView.boundingBox();
    const viewport = page.viewportSize();
    expect(overlayBox).toMatchObject({
      x: 0,
      y: 0,
      width: viewport?.width,
      height: viewport?.height,
    });
    const cardSizeDuring = await noteCard.boundingBox();
    expect(cardSizeDuring?.width).toBe(cardSizeBefore?.width);
    expect(cardSizeDuring?.height).toBeCloseTo(cardSizeBefore?.height ?? 0, 1);

    await page.getByRole('button', { name: 'Close full-page note' }).click();
    await expect(fullPageView).toHaveCount(0);
  } finally {
    await prisma.noteData.delete({ where: { id: note.id } });
  }
});

test('private notes are unavailable to anonymous and other signed-in users', async ({
  page,
}) => {
  const owner = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  test.skip(!owner, `Seeded test user ${userEmail} is not available.`);

  const note = await prisma.noteData.create({
    data: {
      title: `Playwright private note ${Date.now()}`,
      userId: owner!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      visibility: 'PRIVATE',
      textContent: 'Private fixture.',
    },
  });

  try {
    const anonymousResponse = await page.goto(`/notes/${note.id}`);
    expect(anonymousResponse?.status()).toBe(404);

    await signIn(page, adminEmail, adminPassword);
    const otherUserResponse = await page.goto(`/notes/${note.id}`);
    expect(otherUserResponse?.status()).toBe(404);
  } finally {
    await prisma.noteData.delete({ where: { id: note.id } });
  }
});

test('group members can see only notes explicitly shared with their group', async ({
  page,
}) => {
  const member = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true, email: true },
  });
  test.skip(!member, 'The seeded admin account is required.');

  const owner = await createTemporaryUser();
  test.skip(!owner, `Seeded test user ${userEmail} is not available.`);

  const selectedTitle = `Playwright shared note ${Date.now()}`;
  const unselectedTitle = `Playwright unshared note ${Date.now()}`;
  let groupId: number | null = null;

  try {
    const [selectedNote, unselectedNote] = await Promise.all([
      prisma.noteData.create({
        data: {
          title: selectedTitle,
          userId: owner!.id,
          semester: 'Fall 2027',
          subjcode: 'ICS',
          crsenumb: '1010',
          visibility: 'PRIVATE',
          textContent: 'Explicitly shared with this group.',
        },
        select: { id: true },
      }),
      prisma.noteData.create({
        data: {
          title: unselectedTitle,
          userId: owner!.id,
          semester: 'Fall 2027',
          subjcode: 'ICS',
          crsenumb: '1010',
          visibility: 'PRIVATE',
          textContent: 'This note was not shared.',
        },
        select: { id: true },
      }),
    ]);

    const group = await prisma.studyGroup.create({
      data: {
        name: `Playwright shared notes group ${Date.now()}`,
        ownerId: owner!.id,
        members: {
          create: [
            { userId: owner!.id, role: 'OWNER' },
            { userId: member!.id, role: 'MEMBER' },
          ],
        },
      },
    });
    groupId = group.id;

    await signIn(page, owner!.email, userPassword);
    await page.goto(`/groups/${group.id}`);
    await page
      .getByRole('button', { name: 'Add your notes to this group' })
      .click();
    const noteSearch = page.getByLabel('Search your notes');
    await noteSearch.fill(selectedTitle);
    await expect(page.getByText('Showing 1 of 2 notes')).toBeVisible();
    await page.getByLabel(selectedTitle).check();
    await noteSearch.fill('no matching note');
    await expect(page.getByText('1 selected')).toBeVisible();
    await noteSearch.fill('');
    await page.getByRole('button', { name: 'Add 1 note' }).click();
    await expect(page.getByRole('status')).toHaveText(
      'Selected notes added to the group.',
    );

    await expect(
      prisma.studyGroupNote.findUnique({
        where: {
          groupId_noteId: { groupId: group.id, noteId: selectedNote.id },
        },
        select: { addedById: true },
      }),
    ).resolves.toEqual({ addedById: owner!.id });

    const groupNotes = page.locator('#group-notes-list');
    await expect(groupNotes.locator('article')).toHaveCount(1);
    await expect(
      groupNotes.getByRole('heading', { name: selectedTitle }),
    ).toBeVisible();
    await expect(groupNotes).not.toContainText(unselectedTitle);

    await page.context().clearCookies();
    await signIn(page, member!.email, adminPassword);
    await page.goto(`/groups/${group.id}`);
    await expect(
      page.locator('#group-notes-list').getByRole('heading', {
        name: selectedTitle,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: `Remove ${selectedTitle} from group`,
      }),
    ).toHaveCount(0);

    await page.goto(`/notes/${selectedNote.id}`);
    await expect(
      page.getByText('Explicitly shared with this group.'),
    ).toBeVisible();
    const unsharedResponse = await page.goto(`/notes/${unselectedNote.id}`);
    expect(unsharedResponse?.status()).toBe(404);
  } finally {
    if (groupId !== null) {
      await prisma.studyGroup.deleteMany({ where: { id: groupId } });
    }
    await prisma.noteData.deleteMany({
      where: {
        userId: owner!.id,
        title: { in: [selectedTitle, unselectedTitle] },
      },
    });
    await prisma.user.delete({ where: { id: owner!.id } });
  }
});

test('notes and your notes can sort by newest or most upvotes', async ({
  page,
}) => {
  const author = await createTemporaryUser();
  test.skip(!author, `Seeded test user ${userEmail} is not available.`);
  const voters = await Promise.all([
    createTemporaryUser(),
    createTemporaryUser(),
  ]);
  test.skip(
    voters.some((voter) => !voter),
    'Seeded test users are unavailable.',
  );

  const subjectCode = `T${randomBytes(3).toString('hex').toUpperCase()}`;
  const courseNumber = '999';
  const olderTitle = `Playwright popular note ${Date.now()}`;
  const newerTitle = `Playwright newer note ${Date.now()}`;
  const olderNote = await prisma.noteData.create({
    data: {
      title: olderTitle,
      userId: author!.id,
      semester: 'Fall 2027',
      subjcode: subjectCode,
      crsenumb: courseNumber,
      instructor: 'Professor Patel',
      visibility: 'PUBLIC',
      textContent: 'Older note with more upvotes.',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  });
  const newerNote = await prisma.noteData.create({
    data: {
      title: newerTitle,
      userId: author!.id,
      semester: 'Fall 2027',
      subjcode: subjectCode,
      crsenumb: courseNumber,
      instructor: 'Professor Kim',
      visibility: 'PUBLIC',
      textContent: 'Newer note with fewer upvotes.',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
    },
  });
  await prisma.noteVote.createMany({
    data: [
      { userId: voters[0]!.id, noteId: olderNote.id },
      { userId: voters[1]!.id, noteId: olderNote.id },
      { userId: voters[0]!.id, noteId: newerNote.id },
    ],
  });

  const courseFilter = encodeURIComponent(`${subjectCode} ${courseNumber}`);

  try {
    await signIn(page, author!.email, userPassword);

    await page.goto(`/notes?search=${courseFilter}`);
    await expect(page.getByLabel('Search by class or professor')).toHaveValue(
      `${subjectCode} ${courseNumber}`,
    );
    await expect(page.locator('article h2')).toHaveText([
      newerTitle,
      olderTitle,
    ]);

    await page.goto(`/notes?search=${encodeURIComponent('patel')}`);
    await expect(page.getByLabel('Search by class or professor')).toHaveValue(
      'patel',
    );
    await expect(page.locator('article h2')).toHaveText([olderTitle]);

    await page.goto(`/notes?course=${courseFilter}`);
    await expect(page.getByLabel('Sort by')).toHaveValue('time');
    await expect(page.locator('article h2')).toHaveText([
      newerTitle,
      olderTitle,
    ]);
    await page.getByLabel('Sort by').selectOption('upvotes');
    await expect(page).toHaveURL(/sort=upvotes/);
    await expect(page.locator('article h2')).toHaveText([
      olderTitle,
      newerTitle,
    ]);

    await page.goto(`/yournote?course=${courseFilter}`);
    await expect(page.getByLabel('Sort by')).toHaveValue('time');
    await expect(page.locator('article h2')).toHaveText([
      newerTitle,
      olderTitle,
    ]);
    await page.getByLabel('Sort by').selectOption('upvotes');
    await expect(page).toHaveURL(/sort=upvotes/);
    await expect(page.locator('article h2')).toHaveText([
      olderTitle,
      newerTitle,
    ]);
  } finally {
    await prisma.user.deleteMany({
      where: {
        id: { in: [author!.id, voters[0]!.id, voters[1]!.id] },
      },
    });
  }
});

test('signed-in user can create and edit a note', async ({ page }) => {
  const offerings = await prisma.offering.findMany({
    where: {
      meetings: {
        some: { startDate: { not: null }, endDate: { not: null } },
      },
    },
    include: {
      course: true,
      term: true,
      meetings: { select: { days: true, startDate: true, endDate: true } },
    },
    take: 100,
  });
  const offering = offerings.find(
    (item) =>
      getAllowedClassDates(
        item.meetings.map((meeting) => ({
          days: meeting.days,
          startDate: formatDatabaseDate(meeting.startDate),
          endDate: formatDatabaseDate(meeting.endDate),
        })),
      ).length > 0,
  );
  test.skip(
    !offering,
    'No class offering with a valid schedule date is available.',
  );
  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const semesterName =
    offering!.term.semester === '10'
      ? 'Fall'
      : offering!.term.semester === '20'
        ? 'Spring'
        : offering!.term.semester === '30'
          ? 'Summer'
          : `Term ${offering!.term.semester}`;
  const semesterLabel = `${semesterName} ${offering!.term.year}`;
  const title = `Playwright created note ${Date.now()}`;
  const editedTitle = `${title} edited`;
  const noteText = 'Temporary note created and edited by Playwright.';

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/create');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Visibility').selectOption('PRIVATE');
    await page.getByLabel('Search for a course').fill(offering!.course.name);
    const courseChoice = page
      .getByRole('button')
      .filter({
        hasText: `${offering!.course.subjcode} ${formatCourseNumber(offering!.course.crsenumb)} - ${offering!.course.name}`,
      })
      .filter({ hasText: semesterLabel });
    await courseChoice.click();
    await page.getByLabel('Section').selectOption(offering!.seqnumb);
    const dates = getAllowedClassDates(
      offering!.meetings.map((meeting) => ({
        days: meeting.days,
        startDate: formatDatabaseDate(meeting.startDate),
        endDate: formatDatabaseDate(meeting.endDate),
      })),
    );
    await page.getByLabel('Date').selectOption(dates[0]);
    await page.getByLabel('Note Text').fill(noteText);
    const attachmentName = 'playwright-note.pdf';
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]).drawText('First page preview');
    await page.getByLabel('Upload File').setInputFiles({
      name: attachmentName,
      mimeType: 'application/pdf',
      buffer: Buffer.from(await pdf.save()),
    });
    await expect(
      page.getByRole('img', { name: 'First page PDF preview' }),
    ).toBeVisible();
    await expect
      .poll(() => page.locator('input[name="pdfPreview"]').inputValue())
      .toMatch(/^data:image\/jpeg;base64,/);
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page).toHaveURL(/\/yournote$/);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    const createdNote = await prisma.noteData.findFirst({
      where: { userId: user!.id, title },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    expect(createdNote).not.toBeNull();
    const attachment = await prisma.noteData.findUnique({
      where: { id: createdNote!.id },
      select: {
        fileName: true,
        fileMimeType: true,
        fileData: true,
        previewData: true,
      },
    });
    expect(attachment).toMatchObject({
      fileName: attachmentName,
      fileMimeType: 'application/pdf',
    });
    expect(attachment?.fileData?.byteLength).toBeGreaterThan(0);
    expect(attachment?.previewData?.byteLength).toBeGreaterThan(0);

    await page.goto(`/notes/${createdNote!.id}`);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: `Download ${attachmentName}` }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(attachmentName);

    await page.goto(`/notes/${createdNote!.id}/edit`);
    await page.getByLabel('Title').fill(editedTitle);
    await page.getByLabel('Note Text').fill(`${noteText} Updated.`);
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect(page).toHaveURL(/\/yournote$/);
    await expect(
      page.getByRole('heading', { name: editedTitle }),
    ).toBeVisible();
    await expect(
      prisma.noteData.findUnique({
        where: { id: createdNote!.id },
        select: { title: true, textContent: true },
      }),
    ).resolves.toMatchObject({
      title: editedTitle,
      textContent: `${noteText} Updated.`,
    });
  } finally {
    await prisma.noteData.deleteMany({
      where: { userId: user!.id, title: { in: [title, editedTitle] } },
    });
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('email-verification token is single-use', async ({ page }) => {
  const templateUser = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { password: true },
  });
  test.skip(!templateUser, `Seeded test user ${userEmail} is not available.`);

  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const email = temporaryEmail('hawaii.edu');
  const user = await prisma.user.create({
    data: { email, password: templateUser!.password, emailVerifiedAt: null },
    select: { id: true },
  });
  await prisma.emailVerificationToken.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });

  try {
    await page.goto(`/auth/verify-email?token=${token}`);
    await expect(page).toHaveURL(
      new RegExp(`/auth/verify-email/confirm\\?token=${token}$`),
    );
    await expect(
      prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerifiedAt: true },
      }),
    ).resolves.toMatchObject({ emailVerifiedAt: null });
    await expect(
      prisma.emailVerificationToken.findUnique({ where: { tokenHash } }),
    ).resolves.not.toBeNull();

    await page.getByRole('button', { name: 'Confirm email address' }).click();
    await expect(page).toHaveURL(
      /\/auth\/verification-result\?status=success$/,
    );
    await expect(page.getByText('Your email is verified.')).toBeVisible();
    await expect(
      prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerifiedAt: true },
      }),
    ).resolves.toMatchObject({ emailVerifiedAt: expect.any(Date) });
    await expect(
      prisma.emailVerificationToken.findUnique({ where: { tokenHash } }),
    ).resolves.toBeNull();

    await page.goto(`/auth/verify-email?token=${token}`);
    await expect(page).toHaveURL(
      /\/auth\/verification-result\?status=invalid$/,
    );
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test('sign-in distinguishes pending accounts from invalid credentials', async ({
  page,
}) => {
  const templateUser = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { password: true },
  });
  test.skip(!templateUser, `Seeded test user ${userEmail} is not available.`);

  const email = temporaryEmail('hawaii.edu');
  const user = await prisma.user.create({
    data: { email, password: templateUser!.password, emailVerifiedAt: null },
    select: { id: true },
  });

  try {
    const errorAlert = page.locator('.alert-danger[role="alert"]');
    await page.goto('/auth/signin');
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(userPassword);
    await page.getByRole('button', { name: 'Signin' }).click();
    await expect(errorAlert).toContainText('click the link before signing in');

    await page.locator('input[name="password"]').fill('incorrect-password');
    await page.getByRole('button', { name: 'Signin' }).click();
    await expect(errorAlert).toContainText(
      "Email or password is incorrect. If you don't have an account",
    );

    await page
      .locator('input[name="email"]')
      .fill(`missing-${randomBytes(8).toString('hex')}@hawaii.edu`);
    await page.locator('input[name="password"]').fill(userPassword);
    await page.getByRole('button', { name: 'Signin' }).click();
    await expect(errorAlert).toContainText(
      "Email or password is incorrect. If you don't have an account",
    );

    await expect(
      prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerifiedAt: true },
      }),
    ).resolves.toMatchObject({ emailVerifiedAt: null });
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test('note owner can delete a note from Your Notes', async ({ page }) => {
  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  const title = `Playwright delete note ${Date.now()}`;
  const note = await prisma.noteData.create({
    data: {
      title,
      userId: user!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      section: '001',
      visibility: 'PRIVATE',
      textContent: 'Temporary note for delete coverage.',
    },
  });

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/yournote');
    const noteCard = page.locator('article').filter({ hasText: title });
    await expect(noteCard).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await noteCard.getByRole('button', { name: `Delete ${title}` }).click();
    await expect(noteCard).toHaveCount(0);
    await expect(
      prisma.noteData.findUnique({ where: { id: note.id } }),
    ).resolves.toBeNull();
  } finally {
    await prisma.noteData.deleteMany({ where: { id: note.id } });
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('user can vote, bookmark, and report a public note', async ({ page }) => {
  const actor = await createTemporaryUser();
  test.skip(!actor, `Seeded test user ${userEmail} is not available.`);

  const note = await prisma.noteData.findFirst({
    where: { visibility: 'PUBLIC', userId: { not: actor!.id } },
    select: { id: true, title: true, userId: true },
  });
  test.skip(!note, 'A public note by another user is required.');
  const ownerCreditsBefore = await prisma.user.findUnique({
    where: { id: note!.userId },
    select: { upvoteCredits: true },
  });

  try {
    await signIn(page, actor!.email, userPassword);
    await page.goto('/notes');
    const noteCard = page.locator('article').filter({ hasText: note!.title });
    await expect(noteCard).toBeVisible();
    await noteCard.getByRole('link', { name: `View ${note!.title}` }).click();
    await expect(page).toHaveURL(new RegExp(`/notes/${note!.id}$`));
    await page.goto('/notes');
    await expect(noteCard).toBeVisible();

    const voteButton = noteCard.getByRole('button', {
      name: 'Upvote this note',
    });
    await voteButton.click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(
      noteCard.getByRole('button', { name: 'Remove vote' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => {
        const [voteCount, creditCount, owner] = await Promise.all([
          prisma.noteVote.count({
            where: { userId: actor!.id, noteId: note!.id },
          }),
          prisma.voteCredit.count({
            where: { voterId: actor!.id, noteId: note!.id },
          }),
          prisma.user.findUnique({
            where: { id: note!.userId },
            select: { upvoteCredits: true },
          }),
        ]);
        return {
          voteCount,
          creditCount,
          ownerCredits: owner?.upvoteCredits,
        };
      })
      .toEqual({
        voteCount: 1,
        creditCount: 1,
        ownerCredits: (ownerCreditsBefore?.upvoteCredits ?? 0) + 1,
      });

    await noteCard.getByRole('button', { name: 'Bookmark note' }).click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(
      noteCard.getByRole('button', { name: 'Remove bookmark' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() =>
        prisma.noteBookmark.findUnique({
          where: { userId_noteId: { userId: actor!.id, noteId: note!.id } },
        }),
      )
      .not.toBeNull();

    page.once('dialog', (dialog) => dialog.accept());
    await noteCard.getByRole('button', { name: 'Report this note' }).click();
    await expect(
      noteCard.getByRole('button', { name: 'Note reported' }),
    ).toBeDisabled();
    await expect
      .poll(() =>
        prisma.noteReport.count({
          where: { userId: actor!.id, noteId: note!.id },
        }),
      )
      .toBe(1);

    await page.reload();
    await expect(
      noteCard.getByRole('button', { name: 'Remove vote' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      noteCard.getByRole('button', { name: 'Remove bookmark' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      noteCard.getByRole('button', { name: 'Note reported' }),
    ).toBeDisabled();
  } finally {
    await prisma.$transaction(async (transaction) => {
      const removedCredits = await transaction.voteCredit.deleteMany({
        where: { voterId: actor!.id, noteId: note!.id },
      });
      if (removedCredits.count > 0) {
        await transaction.user.updateMany({
          where: { id: note!.userId, upvoteCredits: { gt: 0 } },
          data: { upvoteCredits: { decrement: removedCredits.count } },
        });
      }
      await transaction.user.deleteMany({
        where: { id: actor!.id },
      });
    });
  }
});

test('user can redeem an affordable reward', async ({ page }) => {
  const user = await createTemporaryUser(5);
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/account');
    await page.getByRole('button', { name: 'Redeem', exact: true }).click();
    await expect(page.getByText('Study Buddy Badge redeemed.')).toBeVisible();
    await expect(
      page.locator('p').filter({ hasText: 'Your badges:' }),
    ).toContainText('Study Buddy Badge');
    await expect(
      prisma.user.findUnique({
        where: { id: user!.id },
        select: { upvoteCredits: true },
      }),
    ).resolves.toMatchObject({ upvoteCredits: 0 });
    await expect(
      prisma.rewardRedemption.findUnique({
        where: {
          userId_rewardId: {
            userId: user!.id,
            rewardId: 'study-buddy-badge',
          },
        },
      }),
    ).resolves.not.toBeNull();
  } finally {
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('oversized note uploads are rejected before submission', async ({
  page,
}) => {
  await signIn(page, userEmail, userPassword);
  await page.goto('/create');

  const upload = page.getByLabel('Upload File');
  await upload.setInputFiles({
    name: 'oversized.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });

  await expect(
    page.getByText('The file must be 5 MB or smaller.'),
  ).toBeVisible();
  await expect(upload).toHaveValue('');
});

test('unsupported note attachments are rejected by the server action', async ({
  page,
}) => {
  const offerings = await prisma.offering.findMany({
    where: {
      meetings: {
        some: { startDate: { not: null }, endDate: { not: null } },
      },
    },
    include: {
      course: true,
      term: true,
      meetings: { select: { days: true, startDate: true, endDate: true } },
    },
    take: 100,
  });
  const offering = offerings.find(
    (item) =>
      getAllowedClassDates(
        item.meetings.map((meeting) => ({
          days: meeting.days,
          startDate: formatDatabaseDate(meeting.startDate),
          endDate: formatDatabaseDate(meeting.endDate),
        })),
      ).length > 0,
  );
  test.skip(
    !offering,
    'No class offering with a valid schedule date is available.',
  );

  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);
  const title = `Playwright invalid attachment ${Date.now()}`;

  try {
    const semesterName =
      offering!.term.semester === '10'
        ? 'Fall'
        : offering!.term.semester === '20'
          ? 'Spring'
          : offering!.term.semester === '30'
            ? 'Summer'
            : `Term ${offering!.term.semester}`;
    await signIn(page, user!.email, userPassword);
    await page.goto('/create');
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Search for a course').fill(offering!.course.name);
    await page
      .getByRole('button')
      .filter({
        hasText: `${offering!.course.subjcode} ${formatCourseNumber(offering!.course.crsenumb)} - ${offering!.course.name}`,
      })
      .filter({ hasText: `${semesterName} ${offering!.term.year}` })
      .click();
    await page.getByLabel('Section').selectOption(offering!.seqnumb);
    const dates = getAllowedClassDates(
      offering!.meetings.map((meeting) => ({
        days: meeting.days,
        startDate: formatDatabaseDate(meeting.startDate),
        endDate: formatDatabaseDate(meeting.endDate),
      })),
    );
    await page.getByLabel('Date').selectOption(dates[0]);
    await page.getByLabel('Note Text').fill('This note must not be stored.');
    await page.getByLabel('Upload File').setInputFiles({
      name: 'unsupported.exe',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('unsupported file'),
    });

    const actionResponse = page.waitForResponse((response) => {
      const request = response.request();
      return (
        request.method() === 'POST' && Boolean(request.headers()['next-action'])
      );
    });
    await page.getByRole('button', { name: 'Submit' }).click();
    await actionResponse;
    await expect(page).toHaveURL(/\/create$/);
    await expect
      .poll(() => prisma.noteData.count({ where: { userId: user!.id, title } }))
      .toBe(0);
  } finally {
    await prisma.noteData.deleteMany({ where: { userId: user!.id, title } });
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('admin can delete a note reported by another user', async ({ page }) => {
  const author = await prisma.user.findUnique({
    where: { email: userEmail },
    select: { id: true },
  });
  const admin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  test.skip(!author || !admin, 'Seeded user and admin accounts are required.');

  const title = `Playwright reported note ${Date.now()}`;
  const note = await prisma.noteData.create({
    data: {
      title,
      userId: author!.id,
      semester: 'Fall 2027',
      subjcode: 'ICS',
      crsenumb: '1010',
      visibility: 'PRIVATE',
      textContent: 'Temporary reported note.',
      reports: { create: { userId: admin!.id } },
    },
  });

  try {
    await signIn(page, adminEmail, adminPassword);
    await page.goto('/admin');
    const reportedNote = page.locator('article').filter({ hasText: title });
    await expect(reportedNote).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await reportedNote.getByRole('button', { name: `Delete ${title}` }).click();
    await expect(reportedNote).toHaveCount(0);
    await expect(
      prisma.noteData.findUnique({ where: { id: note.id } }),
    ).resolves.toBeNull();
  } finally {
    await prisma.noteData.deleteMany({ where: { id: note.id } });
  }
});

test('signed-in user can change their password with the current password', async ({
  page,
}) => {
  const user = await createTemporaryUser();
  test.skip(!user, `Seeded test user ${userEmail} is not available.`);
  const changedPassword = `Pw-${randomBytes(8).toString('hex')}`;

  try {
    await signIn(page, user!.email, userPassword);
    await page.goto('/auth/change-password');
    const passwordInputs = page.locator('input[type="password"]');
    await passwordInputs.nth(0).fill('incorrect-current-password');
    await passwordInputs.nth(1).fill(changedPassword);
    await passwordInputs.nth(2).fill(changedPassword);
    await page.getByRole('button', { name: 'Change' }).click();
    await expect(
      page.getByText('Current password is incorrect.'),
    ).toBeVisible();

    const unchangedHash = await prisma.user.findUniqueOrThrow({
      where: { id: user!.id },
      select: { password: true },
    });
    expect(await compare(userPassword, unchangedHash.password)).toBe(true);

    await passwordInputs.nth(0).fill(userPassword);
    await page.getByRole('button', { name: 'Change' }).click();
    await expect(
      page.getByText('Your password has been changed'),
    ).toBeVisible();
    const updatedHash = await prisma.user.findUniqueOrThrow({
      where: { id: user!.id },
      select: { password: true },
    });
    expect(await compare(changedPassword, updatedHash.password)).toBe(true);

    await page.goto('/auth/signout');
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await signIn(page, user!.email, changedPassword);
    await expect(page.getByRole('button', { name: user!.email })).toBeVisible();
  } finally {
    await prisma.user.delete({ where: { id: user!.id } });
  }
});

test('new signup sends a verification email when an E2E inbox is configured', async ({
  page,
}) => {
  const email = process.env.E2E_SIGNUP_EMAIL;
  test.skip(
    !email || !email.toLowerCase().endsWith('@hawaii.edu'),
    'Set E2E_SIGNUP_EMAIL to a dedicated @hawaii.edu test inbox; this test sends email.',
  );

  try {
    await page.goto('/auth/signup');
    await page.locator('input[type="email"]').fill(email!);
    await page.locator('input[type="password"]').nth(0).fill(userPassword);
    await page.locator('input[type="password"]').nth(1).fill(userPassword);
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page.getByRole('status')).toContainText(
      `We sent a verification link to ${email!.toLowerCase()}`,
    );

    const user = await prisma.user.findUnique({
      where: { email: email!.toLowerCase() },
      select: { id: true, emailVerifiedAt: true },
    });
    expect(user?.emailVerifiedAt).toBeNull();
    expect(
      await prisma.emailVerificationToken.findUnique({
        where: { userId: user!.id },
      }),
    ).not.toBeNull();
  } finally {
    await prisma.user.deleteMany({ where: { email: email!.toLowerCase() } });
  }
});

test('admin can open the dashboard while a regular user is denied', async ({
  page,
}) => {
  await signIn(page, adminEmail, adminPassword);
  await page.goto('/admin');
  await expect(
    page.getByRole('heading', { name: 'Admin Dashboard' }),
  ).toBeVisible();

  await signIn(page, userEmail, userPassword);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/not-authorized$/);
  await expect(page.getByText('Not Authorized')).toBeVisible();
});

test('user can sign in and then sign out', async ({ page }) => {
  await signIn(page, userEmail, userPassword);
  await expect(
    page.getByRole('button', { name: 'Create a Note' }),
  ).toBeVisible();

  await page.getByRole('button', { name: userEmail }).click();
  await page.getByRole('link', { name: 'Sign Out' }).click();
  await page.getByRole('button', { name: 'Sign Out' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
