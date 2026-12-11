'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { GroupInviteStatus, GroupRole } from '@prisma/client';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';

async function getCurrentUser() {
  const sessionUser = await loggedInProtectedPage();
  const user = await prisma.user.findUnique({
    where: { email: sessionUser.email },
  });
  if (!user) redirect('/auth/signin');
  return user;
}

function readText(formData: FormData, field: string) {
  const value = formData.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

function readId(formData: FormData, field: string) {
  const value = Number(formData.get(field));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function readIds(formData: FormData, field: string) {
  const values = formData.getAll(field);
  const ids: number[] = [];

  for (const value of values) {
    if (typeof value !== 'string') return null;
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) return null;
    ids.push(id);
  }

  return [...new Set(ids)];
}

export async function createGroup(formData: FormData) {
  const user = await getCurrentUser();
  const name = readText(formData, 'name');
  const description = readText(formData, 'description');

  if (!name) return { success: false as const, message: 'Group name is required.' };
  if (name.length > 80) {
    return { success: false as const, message: 'Group name must be 80 characters or fewer.' };
  }
  if (description.length > 500) {
    return { success: false as const, message: 'Description must be 500 characters or fewer.' };
  }

  const inviteEmails = readText(formData, 'invites')
    .split(/[,;\n]/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const invitees = inviteEmails.length
    ? await prisma.user.findMany({
        where: { email: { in: [...new Set(inviteEmails)] } },
        select: { id: true, email: true },
      })
    : [];

  const group = await prisma.studyGroup.create({
    data: {
      name,
      description: description || null,
      ownerId: user.id,
      members: {
        create: { userId: user.id, role: GroupRole.OWNER },
      },
      invites: {
        create: invitees
          .filter((invitee) => invitee.id !== user.id)
          .map((invitee) => ({
            inviterId: user.id,
            inviteeId: invitee.id,
          })),
      },
    },
  });

  revalidatePath('/groups');
  return { success: true as const, groupId: group.id };
}

export async function inviteToGroup(formData: FormData) {
  const user = await getCurrentUser();
  const groupId = readId(formData, 'groupId');
  const email = readText(formData, 'email').toLowerCase();
  if (!groupId || !email) {
    return { success: false as const, message: 'Enter a valid email address.' };
  }

  const membership = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId: user.id } },
  });
  if (!membership) {
    return {
      success: false as const,
      message: 'You are not a member of this group.',
    };
  }

  const invitee = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!invitee) {
    return {
      success: false as const,
      message: 'No account was found with that email.',
    };
  }
  if (invitee.id === user.id) {
    return { success: false as const, message: 'You cannot invite yourself.' };
  }

  const existingMember = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId: invitee.id } },
  });
  if (existingMember) {
    return {
      success: false as const,
      message: 'That user is already in the group.',
    };
  }

  await prisma.studyGroupInvite.upsert({
    where: { groupId_inviteeId: { groupId, inviteeId: invitee.id } },
    update: {
      inviterId: user.id,
      status: GroupInviteStatus.PENDING,
    },
    create: {
      groupId,
      inviterId: user.id,
      inviteeId: invitee.id,
      status: GroupInviteStatus.PENDING,
    },
  });

  revalidatePath('/groups');
  revalidatePath(`/groups/${groupId}`);
  return { success: true as const, message: 'Invitation sent.' };
}

export async function addNotesToGroup(formData: FormData) {
  const user = await getCurrentUser();
  const groupId = readId(formData, 'groupId');
  const noteIds = readIds(formData, 'noteIds');
  if (!groupId || !noteIds?.length) {
    return { success: false as const, message: 'Select at least one note.' };
  }

  const membership = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId: user.id } },
    select: { id: true },
  });
  if (!membership) {
    return {
      success: false as const,
      message: 'You are not a member of this group.',
    };
  }

  const ownedNotes = await prisma.noteData.findMany({
    where: { id: { in: noteIds }, userId: user.id },
    select: { id: true },
  });
  if (ownedNotes.length !== noteIds.length) {
    return {
      success: false as const,
      message: 'You can only add notes that you own.',
    };
  }

  await prisma.studyGroupNote.createMany({
    data: noteIds.map((noteId) => ({
      groupId,
      noteId,
      addedById: user.id,
    })),
    skipDuplicates: true,
  });

  revalidatePath(`/groups/${groupId}`);
  return { success: true as const, message: 'Selected notes added to the group.' };
}

export async function removeNoteFromGroup(formData: FormData) {
  const user = await getCurrentUser();
  const groupId = readId(formData, 'groupId');
  const noteId = readId(formData, 'noteId');
  if (!groupId || !noteId) {
    return { success: false as const, message: 'Invalid group note.' };
  }

  const membership = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId: user.id } },
    select: { id: true },
  });
  if (!membership) {
    return {
      success: false as const,
      message: 'You are not a member of this group.',
    };
  }

  const group = await prisma.studyGroup.findUnique({
    where: { id: groupId },
    select: { ownerId: true },
  });
  if (!group) {
    return { success: false as const, message: 'Group not found.' };
  }

  const deleted = await prisma.studyGroupNote.deleteMany({
    where: {
      groupId,
      noteId,
      ...(group.ownerId === user.id ? {} : { addedById: user.id }),
    },
  });
  if (deleted.count === 0) {
    return {
      success: false as const,
      message: 'You cannot remove this note from the group.',
    };
  }

  revalidatePath(`/groups/${groupId}`);
  revalidatePath(`/notes/${noteId}`);
  return { success: true as const, message: 'Note removed from the group.' };
}

export async function respondToInvite(formData: FormData) {
  const user = await getCurrentUser();
  const inviteId = readId(formData, 'inviteId');
  const action = readText(formData, 'action');
  if (!inviteId || (action !== 'accept' && action !== 'decline')) {
    return { success: false as const, message: 'Invalid invitation response.' };
  }

  const invite = await prisma.studyGroupInvite.findFirst({
    where: {
      id: inviteId,
      inviteeId: user.id,
      status: GroupInviteStatus.PENDING,
    },
  });
  if (!invite) {
    return { success: false as const, message: 'Invitation not found.' };
  }

  if (action === 'accept') {
    await prisma.$transaction([
      prisma.studyGroupMember.upsert({
        where: {
          groupId_userId: { groupId: invite.groupId, userId: user.id },
        },
        update: {},
        create: {
          groupId: invite.groupId,
          userId: user.id,
          role: GroupRole.MEMBER,
        },
      }),
      prisma.studyGroupInvite.update({
        where: { id: invite.id },
        data: { status: GroupInviteStatus.ACCEPTED },
      }),
    ]);
  } else {
    await prisma.studyGroupInvite.update({
      where: { id: invite.id },
      data: { status: GroupInviteStatus.DECLINED },
    });
  }

  revalidatePath('/groups');
  revalidatePath(`/groups/${invite.groupId}`);
  return { success: true as const };
}
