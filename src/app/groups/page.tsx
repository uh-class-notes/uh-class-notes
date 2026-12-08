import { redirect } from 'next/navigation';
import GroupsPageClient from '@/components/GroupsPageClient';
import { loggedInProtectedPage } from '@/lib/page-protection';
import { prisma } from '@/lib/prisma';
import { GroupInviteStatus } from '@prisma/client';

const Groups = async () => {
  const sessionUser = await loggedInProtectedPage();
  const user = await prisma.user.findUnique({
    where: { email: sessionUser.email },
    select: { id: true },
  });
  if (!user) redirect('/auth/signin');

  const [memberships, invites] = await Promise.all([
    prisma.studyGroupMember.findMany({
      where: { userId: user.id },
      include: {
        group: {
          include: { _count: { select: { members: true } } },
        },
      },
      orderBy: { joinedAt: 'desc' },
    }),
    prisma.studyGroupInvite.findMany({
      where: {
        inviteeId: user.id,
        status: GroupInviteStatus.PENDING,
      },
      include: {
        group: {
          select: { id: true, name: true, description: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const groups = memberships.map(({ group }) => ({
    id: group.id,
    name: group.name,
    description: group.description,
    _count: group._count,
  }));

  return <GroupsPageClient groups={groups} invites={invites} />;
};

export default Groups;
