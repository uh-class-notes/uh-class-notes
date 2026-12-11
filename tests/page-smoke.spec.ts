import { expect, test } from '@playwright/test';

test('sign-in page renders its credential form', async ({ page }) => {
  await page.goto('/auth/signin');

  await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Signin' })).toBeVisible();
});

test('sign-up page validates mismatched passwords without submitting', async ({
  page,
}) => {
  await page.goto('/auth/signup');

  await expect(page.getByRole('heading', { name: 'Sign Up' })).toBeVisible();
  await page.locator('input[type="email"]').fill('student@hawaii.edu');
  await page.locator('input[type="password"]').nth(0).fill('password1');
  await page.locator('input[type="password"]').nth(1).fill('different1');
  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.getByText('Confirm Password does not match')).toBeVisible();
});

test('sign-up explains that only UH email addresses are accepted', async ({
  page,
}) => {
  await page.goto('/auth/signup');
  await page.locator('input[type="email"]').fill('student@example.com');
  await page.locator('input[type="password"]').nth(0).fill('password1');
  await page.locator('input[type="password"]').nth(1).fill('password1');
  await page.getByRole('button', { name: 'Register' }).click();

  await expect(
    page.getByText('Only @hawaii.edu email addresses are accepted.', {
      exact: true,
    }),
  ).toBeVisible();
});

test('change-password page renders its form', async ({ page }) => {
  await page.goto('/auth/change-password');

  await expect(
    page.getByRole('heading', { name: 'Change Password' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change' })).toBeVisible();
});

test('sign-out page offers confirmation and cancellation', async ({ page }) => {
  await page.goto('/auth/signout');

  await expect(
    page.getByRole('heading', { name: 'Do you want to sign out?' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveAttribute(
    'href',
    '/',
  );
});

test('group view opens its invite and member dialogs', async ({ page }) => {
  await page.goto('/groupview');

  await page.getByText('Invite', { exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Invite People');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.getByText('View Group Members').click();
  await expect(page.getByRole('dialog')).toContainText('Group Members');
});

test('email-verification result pages show the matching status', async ({
  page,
}) => {
  await page.goto('/auth/verification-result?status=success');
  await expect(page.getByText('Your email is verified.')).toBeVisible();

  await page.goto('/auth/verification-result?status=expired');
  await expect(page.getByText('This verification link has expired.')).toBeVisible();

  await page.goto('/auth/verification-result');
  await expect(page.getByText('This verification link is invalid')).toBeVisible();
});

test('not-authorized page displays its access message', async ({ page }) => {
  await page.goto('/not-authorized');

  await expect(page.getByText('Not Authorized')).toBeVisible();
});

test('invalid note and group IDs return not found', async ({ page }) => {
  const noteResponse = await page.goto('/notes/0');
  expect(noteResponse?.status()).toBe(404);

  const groupResponse = await page.goto('/groups/0');
  expect(groupResponse?.status()).toBe(404);
});