import { expect, test } from '@playwright/test';
import {
  formatCourseNumber,
  formatSectionNumber,
} from '../src/lib/class-format';

test('formats padded course numbers without truncating three-digit values', () => {
  expect(formatCourseNumber('210')).toBe('210');
  expect(formatCourseNumber('2100')).toBe('210');
  expect(formatCourseNumber('1234')).toBe('1234');
  expect(formatCourseNumber('465B')).toBe('465B');
  expect(formatSectionNumber('002')).toBe('2');
  expect(formatSectionNumber('010')).toBe('10');
  expect(formatSectionNumber('A02')).toBe('A02');
});

test('subject filters apply only after pressing Display', async ({
  page,
}) => {
  await page.goto('/notes');

  const subjectCodeSelect = page.getByLabel('Subject code');
  await expect(subjectCodeSelect).toBeEnabled();
  await expect(page.getByLabel('Year')).toHaveValue('');
  await expect(page.getByLabel('Semester')).toBeDisabled();

  const subjectCodeOptions = await subjectCodeSelect.locator('option').count();
  test.skip(
    subjectCodeOptions < 2,
    'No registered subject codes are available.',
  );
  const subjectCode = await subjectCodeSelect
    .locator('option')
    .nth(1)
    .getAttribute('value');
  test.skip(!subjectCode, 'No registered subject codes are available.');
  expect(subjectCodeOptions).toBeGreaterThan(1);
  await subjectCodeSelect.selectOption(subjectCode!);
  await expect(page).toHaveURL(/\/notes$/);
  await page.getByRole('button', { name: 'Display' }).click();
  await expect(page).toHaveURL(
    new RegExp(`[?&]subjcode=${encodeURIComponent(subjectCode!)}(?:&|$)`),
  );
});

test('saved classes affect only the Saved view', async ({ page }) => {
  const savedClass = JSON.stringify(['2027', 'Fall', 'ZZZ', '999', '002']);
  const query = encodeURIComponent(savedClass);

  await page.goto('/notes');
  const allNotesCount = await page.locator('article').count();

  await page.goto(`/notes?classView=saved&classes=${query}`);
  const savedNotes = page.locator('article');
  const savedClassCheckbox = page.getByRole('checkbox', { name: /ZZZ.*2/ });
  await expect(savedClassCheckbox).toBeChecked();
  const savedNoteTexts = await savedNotes.allTextContents();
  expect(
    savedNoteTexts.every(
      (text) => text.includes('Fall 2027') && text.includes('Section 002'),
    ),
  ).toBe(true);
  if (savedNoteTexts.length === 0) {
    await expect(page.getByRole('heading', { name: 'No notes found' })).toBeVisible();
    await expect(
      page.getByText('No notes were found for the selected classes.'),
    ).toBeVisible();
  }

  await savedClassCheckbox.click();
  await expect(savedClassCheckbox).not.toBeChecked();
  await expect(savedNotes).toHaveCount(0);
  await expect(
    page.getByText('Select at least one saved class to display notes.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/[?&]classView=search(?:&|$)/);
  await expect(page.locator('article')).toHaveCount(allNotesCount);
});
