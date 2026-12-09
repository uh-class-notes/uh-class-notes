import { Alert } from 'react-bootstrap';
import Link from 'next/link';

type VerificationResultPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const VerificationResultPage = async ({
  searchParams,
}: VerificationResultPageProps) => {
  const { status } = await searchParams;
  const verified = status === 'success';
  const expired = status === 'expired';

  return (
    <main className="container py-5">
      <h1>Email verification</h1>
      <Alert variant={verified ? 'success' : 'warning'}>
        {verified
          ? 'Your email is verified. You can now sign in.'
          : expired
            ? 'This verification link has expired. Sign up again to receive a new link.'
            : 'This verification link is invalid or has already been used.'}
      </Alert>
      {expired ? (
        <Link href="/auth/signup" className="btn btn-primary">
          Sign up again
        </Link>
      ) : (
        <Link href="/auth/signin" className="btn btn-primary">
          Sign in
        </Link>
      )}
    </main>
  );
};

export default VerificationResultPage;
