import nodemailer from 'nodemailer';

export async function sendVerificationEmail(email: string, token: string) {
  const gmailUser = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD;
  const appUrl = process.env.AUTH_URL;

  if (!gmailUser || !appPassword || !appUrl) {
    throw new Error(
      'Email verification is not configured. Set GMAIL_USER, GMAIL_APP_PASSWORD, and AUTH_URL.',
    );
  }

  const verificationUrl = new URL('/auth/verify-email', appUrl);
  verificationUrl.searchParams.set('token', token);

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: appPassword.replace(/\s/g, ''),
    },
  });

  try {
    await transporter.sendMail({
      from: { name: 'UH Class Notes', address: gmailUser },
      to: email,
      subject: 'Verify your UH Class Notes email',
      html: `<p>Confirm your email address to finish creating your account.</p><p><a href="${verificationUrl.toString()}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
      text: `Confirm your email address to finish creating your account: ${verificationUrl.toString()}\n\nThis link expires in 24 hours.`,
    });
  } finally {
    transporter.close();
  }
}
