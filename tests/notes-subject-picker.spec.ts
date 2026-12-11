import { expect, test } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { prisma } from '../src/lib/prisma';
import { parsePdfScheduleInfo } from '../src/lib/pdfSchedule';
import {
  formatCourseNumber,
  formatSectionNumber,
} from '../src/lib/class-format';
import { getRegisteredClassSections } from '../src/lib/noteFilters';

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('formats padded course numbers without truncating three-digit values', () => {
  expect(formatCourseNumber('210')).toBe('210');
  expect(formatCourseNumber('2100')).toBe('210');
  expect(formatCourseNumber('1234')).toBe('1234');
  expect(formatCourseNumber('465B')).toBe('465B');
  expect(formatSectionNumber('002')).toBe('2');
  expect(formatSectionNumber('010')).toBe('10');
  expect(formatSectionNumber('A02')).toBe('A02');
});

test('PDF schedule parser extracts CRNs and semester', () => {
  const schedule = 'My Pathway Registration: Fall 2099\nCRN: 99999\nCRN: 99999';
  expect(parsePdfScheduleInfo(schedule)).toEqual({
    crns: ['99999'],
    year: 2099,
    semester: 'Fall',
    termCode: '10',
  });
});

test('class search options show whether public notes are available', async ({
  page,
}) => {
  const classSection = (
    await getRegisteredClassSections({ visibility: 'PUBLIC' })
  ).find((option) => option.noteCount > 0);
  test.skip(!classSection, 'No public notes match a registered class section.');

  const { year, semester, subjcode, crsenumb, section } = classSection!;

  const optionText = async (label: string, value: string) =>
    page.getByLabel(label).locator('option').evaluateAll(
      (options, optionValue) =>
        options
          .find((option) => option.getAttribute('value') === optionValue)
          ?.textContent?.trim() ?? '',
      value,
    );

  await page.goto('/notes');
  await page.getByLabel('Year').selectOption(year);
  await page.getByLabel('Semester').selectOption(semester);
  expect(await optionText('Subject code', subjcode)).toBe(
    `${subjcode} - Notes available`,
  );
  await page.getByLabel('Subject code').selectOption(subjcode);
  expect(await optionText('Course number', crsenumb)).toBe(
    `${formatCourseNumber(crsenumb)} - Notes available`,
  );
  await page.getByLabel('Course number').selectOption(crsenumb);
  expect(await optionText('Section', section)).toBe(
    `${formatSectionNumber(section)} - Notes available`,
  );
});

test('PDF upload imports seeded CRNs into Saved view', async ({ page }) => {
  const pdf = await PDFDocument.create();
  const pageOne = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pageOne.drawText('My Pathway Registration: Fall 2099', {
    x: 50,
    y: 740,
    size: 18,
    font,
  });
  pageOne.drawText('CRN: 99999', {
    x: 50,
    y: 700,
    size: 14,
    font,
  });
  const pdfBytes = await pdf.save();

  await page.goto('/notes?classView=saved');
  const importPanel = page.locator('details').filter({
    has: page.getByText('Import classes from PDF'),
  });
  await importPanel.locator('summary').click();
  await expect(importPanel).toHaveAttribute('open', '');

  await importPanel.locator('input[type="file"]').setInputFiles({
    name: 'registration.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(pdfBytes),
  });
  await importPanel
    .getByRole('button', { name: 'Add classes from PDF' })
    .click();

  await expect(page).toHaveURL(/classView=saved/);
  await expect(page.getByText('1 class found in the PDF.')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /E2E 101.*1/ })).toBeChecked();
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
