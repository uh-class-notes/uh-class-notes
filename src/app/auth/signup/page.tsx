'use client';

import { useForm } from 'react-hook-form';
import { useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import * as Yup from 'yup';
import {
  Alert,
  Card,
  Col,
  Container,
  Button,
  Form,
  Row,
} from 'react-bootstrap';
import { createUser } from '@/lib/userActions';
import {
  isHawaiiEduEmail,
  normalizeEmailAddress,
} from '@/lib/email-validation';

type SignUpForm = {
  email: string;
  password: string;
  confirmPassword: string;
  // acceptTerms: boolean;
};

/** The sign up page. */
const SignUp = () => {
  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .trim()
      .required('Email is required')
      .email('Email is invalid')
      .test(
        'hawaii-edu-domain',
        'Only @hawaii.edu email addresses are accepted.',
        (value) => !value || isHawaiiEduEmail(value),
      ),
    password: Yup.string()
      .required('Password is required')
      .min(6, 'Password must be at least 6 characters')
      .max(40, 'Password must not exceed 40 characters'),
    confirmPassword: Yup.string()
      .required('Confirm Password is required')
      .oneOf([Yup.ref('password'), ''], 'Confirm Password does not match'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SignUpForm>({
    resolver: yupResolver(validationSchema),
  });
  const [verificationSentTo, setVerificationSentTo] = useState('');
  const [registrationError, setRegistrationError] = useState('');

  const onSubmit = async (data: SignUpForm) => {
    const email = normalizeEmailAddress(data.email);
    setRegistrationError('');

    try {
      await createUser({ email, password: data.password });
      setVerificationSentTo(email);
    } catch (error) {
      console.error('Account registration failed.', error);
      setRegistrationError(
        error instanceof Error &&
          (error.message.startsWith('Only @hawaii.edu') ||
            error.message.startsWith('An account with this email'))
          ? error.message
          : 'Unable to complete registration. Please try again later.',
      );
    }
  };

  return (
    <main>
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={8} md={6} lg={5}>
            <h1 className="text-center">Sign Up</h1>
            <Card>
              <Card.Body>
                {verificationSentTo ? (
                  <Alert variant="success" role="status">
                    We sent a verification link to {verificationSentTo}. Open
                    that email to verify your account before signing in.
                  </Alert>
                ) : (
                  <>
                    {registrationError && (
                      <Alert variant="danger" role="alert">
                        {registrationError}
                      </Alert>
                    )}
                    <Form onSubmit={handleSubmit(onSubmit)}>
                      <Form.Group className="form-group">
                        <Form.Label>Email</Form.Label>
                        <input
                          type="email"
                          autoComplete="email"
                          {...register('email')}
                          className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                        />
                        <Form.Text className="text-muted d-block">
                          Sign-up only accepts UH email addresses ending in
                          @hawaii.edu.
                        </Form.Text>
                        <div
                          className={`invalid-feedback ${errors.email ? 'd-block' : ''}`}
                          role={errors.email ? 'alert' : undefined}
                        >
                          {errors.email?.message}
                        </div>
                      </Form.Group>

                      <Form.Group className="form-group">
                        <Form.Label>Password</Form.Label>
                        <input
                          type="password"
                          {...register('password')}
                          className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                        />
                        <div
                          className={`invalid-feedback ${errors.password ? 'd-block' : ''}`}
                          role={errors.password ? 'alert' : undefined}
                        >
                          {errors.password?.message}
                        </div>
                      </Form.Group>
                      <Form.Group className="form-group">
                        <Form.Label>Confirm Password</Form.Label>
                        <input
                          type="password"
                          {...register('confirmPassword')}
                          className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                        />
                        <div
                          className={`invalid-feedback ${errors.confirmPassword ? 'd-block' : ''}`}
                          role={errors.confirmPassword ? 'alert' : undefined}
                        >
                          {errors.confirmPassword?.message}
                        </div>
                      </Form.Group>
                      <Form.Group className="form-group py-3">
                        <Row>
                          <Col>
                            <Button
                              type="submit"
                              className="btn btn-primary"
                              disabled={isSubmitting}
                            >
                              {isSubmitting ? 'Sending...' : 'Register'}
                            </Button>
                          </Col>
                          <Col>
                            <Button
                              type="button"
                              onClick={() => reset()}
                              className="btn btn-warning float-right"
                            >
                              Reset
                            </Button>
                          </Col>
                        </Row>
                      </Form.Group>
                    </Form>
                  </>
                )}
              </Card.Body>
              <Card.Footer>
                Already have an account?
                <a href="/auth/signin">Sign in</a>
              </Card.Footer>
            </Card>
          </Col>
        </Row>
      </Container>
    </main>
  );
};

export default SignUp;
