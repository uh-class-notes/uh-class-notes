import { signOut } from '@/lib/auth';
import { Button, Col, Row } from 'react-bootstrap';

async function confirmSignOut() {
  'use server';
  await signOut({ redirectTo: '/' });
}

const SignOut = () => (
  <Col id="signout-page" className="text-center py-3">
    <h2>Do you want to sign out?</h2>
    <Row>
      <Col xs={4} />
      <Col>
        <form action={confirmSignOut}>
          <Button type="submit" variant="danger">
            Sign Out
          </Button>
        </form>
      </Col>
      <Col>
        <Button variant="secondary" href="/">
          Cancel
        </Button>
      </Col>
      <Col xs={4} />
    </Row>
  </Col>
);

export default SignOut;
