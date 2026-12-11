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

  const [groups, invites] = await Promise.all([
    prisma.studyGroup.findMany({
      where: {
        OR: [
          { ownerId: user.id },
          { members: { some: { userId: user.id } } },
        ],
      },
      include: { _count: { select: { members: true } } },
      orderBy: { createdAt: 'desc' },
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

  return <GroupsPageClient groups={groups} invites={invites} />;
};

export default Groups;
