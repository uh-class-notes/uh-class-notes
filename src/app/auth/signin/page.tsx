'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react'; // v5 compatible
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
} from 'react-bootstrap';

/** The sign in page. */
const SignIn = () => {
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email');
    const password = formData.get('password');
    setErrorMessage('');

    if (typeof email !== 'string' || typeof password !== 'string') {
      setErrorMessage('Email or password is incorrect. Please try again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn('credentials', {
        redirect: false,
        redirectTo: '/',
        email,
        password,
      });

      if (result.error) {
        setErrorMessage(
          result.code === 'email_not_verified'
            ? 'Please open your verification email and click the link before signing in.'
            : "Email or password is incorrect. If you don't have an account, sign up first.",
        );
        return;
      }

      if (result.url) {
        window.location.assign(result.url);
        return;
      }

      setErrorMessage('Unable to sign in right now. Please try again.');
    } catch (error) {
      console.error('Sign-in request failed.', error);
      setErrorMessage('Unable to sign in right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main>
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={8} md={6} lg={5}>
            <h1 className="text-center">Sign In</h1>
            <Card>
              <Card.Body>
                {errorMessage && (
                  <Alert variant="danger" role="alert">
                    {errorMessage}
                  </Alert>
                )}
                <Form method="post" onSubmit={handleSubmit}>
                  <Form.Group controlId="formBasicEmail">
                    <Form.Label>Email</Form.Label>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      className="form-control"
                    />
                  </Form.Group>
                  <Form.Group>
                    <Form.Label>Password</Form.Label>
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      className="form-control"
                    />
                  </Form.Group>
                  <Button
                    type="submit"
                    className="mt-3"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Signing in...' : 'Signin'}
                  </Button>
                </Form>
              </Card.Body>
              <Card.Footer>
                Don&apos;t have an account?
                <a href="/auth/signup">Sign up</a>
              </Card.Footer>
            </Card>
          </Col>
        </Row>
      </Container>
    </main>
  );
};

export default SignIn;
