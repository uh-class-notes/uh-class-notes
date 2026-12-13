import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';

type ConfirmEmailPageProps = {
  searchParams: Promise<{ token?: string }>;
};

const ConfirmEmailPage = async ({ searchParams }: ConfirmEmailPageProps) => {
  const { token } = await searchParams;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    redirect('/auth/verification-result?status=invalid');
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const verification = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    select: { expiresAt: true },
  });
  if (!verification) {
    redirect('/auth/verification-result?status=invalid');
  }
  if (verification.expiresAt <= new Date()) {
    redirect('/auth/verification-result?status=expired');
  }

  return (
    <main className="container py-5">
      <h1>Confirm your email</h1>
      <p>
        Confirm that you own this email address to finish creating your account.
      </p>
      <form action="/auth/verify-email" method="post">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className="btn btn-primary">
          Confirm email address
        </button>
      </form>
    </main>
  );
};

export default ConfirmEmailPage;
