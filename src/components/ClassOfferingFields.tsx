'use client';

import { useState } from 'react';
import { Col, Form, Row } from 'react-bootstrap';
import {
  formatCourseNumber,
  formatSectionNumber,
  formatSemesterName,
} from '@/lib/class-format';
import {
  getAllowedClassDates,
  type ClassMeetingSchedule,
} from '@/lib/class-schedule';

export type ClassOption = {
  subjcode: string;
  crsenumb: string;
  seqnumb: string;
  lastName: string | null;
  subjectName: string;
  courseName: string;
  termCode: string;
  year: number;
  semesterCode: string;
  meetings: ClassMeetingSchedule[];
};

type CourseChoice = {
  key: string;
  subjcode: string;
  crsenumb: string;
  courseName: string;
  termCode: string;
  year: number;
  semesterCode: string;
};

type ClassOfferingFieldsProps = {
  classOptions: ClassOption[];
  initial?: {
    semester: string;
    subjcode: string;
    crsenumb: string;
    section: string | null;
    noteDate: string | null;
  };
};

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
}

function courseChoiceKey(choice: Omit<CourseChoice, 'key'>) {
  return `${choice.termCode}|${choice.subjcode}|${choice.crsenumb}`;
}

function courseChoiceTermLabel(
  choice: CourseChoice,
  classOptions: ClassOption[],
) {
  const termCodes = uniqueSorted(
    classOptions
      .filter(
        (item) =>
          item.year === choice.year &&
          item.semesterCode === choice.semesterCode,
      )
      .map((item) => item.termCode),
  );
  const termLabel = termCodes.length > 1 ? `, term ${choice.termCode}` : '';

  return `${formatSemesterName(choice.semesterCode)} ${choice.year}${termLabel}`;
}

function courseChoiceLabel(choice: CourseChoice, classOptions: ClassOption[]) {
  return `${choice.subjcode} ${formatCourseNumber(choice.crsenumb)} - ${choice.courseName} (${courseChoiceTermLabel(choice, classOptions)})`;
}

function findInitialOffering(
  classOptions: ClassOption[],
  initial: ClassOfferingFieldsProps['initial'],
) {
  if (!initial) return null;

  const isMatchingCourse = (item: ClassOption) =>
    `${formatSemesterName(item.semesterCode)} ${item.year}` ===
      initial.semester &&
    item.subjcode === initial.subjcode &&
    item.crsenumb === initial.crsenumb;

  return (
    classOptions.find(
      (item) =>
        isMatchingCourse(item) && item.seqnumb === (initial.section ?? ''),
    ) ??
    classOptions.find(isMatchingCourse) ??
    null
  );
}

const ClassOfferingFields = ({
  classOptions,
  initial,
}: ClassOfferingFieldsProps) => {
  const initialOffering = findInitialOffering(classOptions, initial);
  const courseChoiceMap = new Map<string, CourseChoice>();
  for (const item of classOptions) {
    const choice = {
      subjcode: item.subjcode,
      crsenumb: item.crsenumb,
      courseName: item.courseName,
      termCode: item.termCode,
      year: item.year,
      semesterCode: item.semesterCode,
    };
    const key = courseChoiceKey(choice);
    if (!courseChoiceMap.has(key)) {
      courseChoiceMap.set(key, { ...choice, key });
    }
  }
  const courseChoices = Array.from(courseChoiceMap.values()).sort((a, b) =>
    courseChoiceLabel(a, classOptions).localeCompare(
      courseChoiceLabel(b, classOptions),
    ),
  );
  const initialCourseChoice = initialOffering
    ? (courseChoices.find(
        (choice) =>
          choice.termCode === initialOffering.termCode &&
          choice.subjcode === initialOffering.subjcode &&
          choice.crsenumb === initialOffering.crsenumb,
      ) ?? null)
    : null;
  const [year, setYear] = useState(
    initialOffering ? String(initialOffering.year) : '',
  );
  const [semesterCode, setSemesterCode] = useState(
    initialOffering?.semesterCode ?? '',
  );
  const [termCode, setTermCode] = useState(initialOffering?.termCode ?? '');
  const [courseSearch, setCourseSearch] = useState(
    initialCourseChoice
      ? courseChoiceLabel(initialCourseChoice, classOptions)
      : '',
  );
  const [selectedCourseKey, setSelectedCourseKey] = useState(
    initialCourseChoice?.key ?? '',
  );
  const [showCourseResults, setShowCourseResults] = useState(false);
  const [subjcode, setSubjcode] = useState(initialOffering?.subjcode ?? '');
  const [crsenumb, setCrsenumb] = useState(initialOffering?.crsenumb ?? '');
  const [section, setSection] = useState(
    initialOffering && initial?.section === initialOffering.seqnumb
      ? initialOffering.seqnumb
      : '',
  );
  const [noteDate, setNoteDate] = useState(initial?.noteDate ?? '');

  const years = uniqueSorted(classOptions.map((item) => String(item.year)));
  const semesters = uniqueSorted(
    classOptions
      .filter((item) => String(item.year) === year)
      .map((item) => item.semesterCode),
  );
  const termOptions = classOptions.filter(
    (item) => String(item.year) === year && item.semesterCode === semesterCode,
  );
  const termCodes = uniqueSorted(termOptions.map((item) => item.termCode));
  const selectedTermCode = termCode || termCodes[0] || '';
  const catalog = classOptions.filter(
    (item) => item.termCode === selectedTermCode,
  );
  const subjectCodes = uniqueSorted(catalog.map((item) => item.subjcode));
  const courseNumbers = uniqueSorted(
    catalog
      .filter((item) => item.subjcode === subjcode)
      .map((item) => item.crsenumb),
  );
  const matchingSections = catalog.filter(
    (item) => item.subjcode === subjcode && item.crsenumb === crsenumb,
  );
  const selectedSection =
    matchingSections.find((item) => item.seqnumb === section) ?? null;
  const allowedDates = selectedSection
    ? getAllowedClassDates(selectedSection.meetings)
    : [];
  const selectedNoteDate = allowedDates.includes(noteDate) ? noteDate : '';
  const instructor = selectedSection?.lastName ?? '';
  const searchTerms = courseSearch.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const matchingCourseChoices =
    searchTerms.length > 0
      ? courseChoices
          .filter((choice) => {
            const searchText = [
              choice.subjcode,
              formatCourseNumber(choice.crsenumb),
              choice.courseName,
              courseChoiceTermLabel(choice, classOptions),
              String(choice.year),
              choice.termCode,
            ]
              .join(' ')
              .toLowerCase();
            return searchTerms.every((term) => searchText.includes(term));
          })
          .slice(0, 8)
      : [];

  const clearCourseSearch = () => {
    setCourseSearch('');
    setSelectedCourseKey('');
    setShowCourseResults(false);
  };

  const selectCourse = (choice: CourseChoice) => {
    setYear(String(choice.year));
    setSemesterCode(choice.semesterCode);
    setTermCode(choice.termCode);
    setSubjcode(choice.subjcode);
    setCrsenumb(choice.crsenumb);
    setSection('');
    setCourseSearch(courseChoiceLabel(choice, classOptions));
    setSelectedCourseKey(choice.key);
    setShowCourseResults(false);
  };

  return (
    <>
      <Form.Group className="mb-3" controlId="noteCourseSearch">
        <Form.Label>Search for a course</Form.Label>
        <Form.Control
          type="search"
          value={courseSearch}
          onChange={(event) => {
            setCourseSearch(event.target.value);
            setSelectedCourseKey('');
            setShowCourseResults(true);
            setYear('');
            setSemesterCode('');
            setTermCode('');
            setSubjcode('');
            setCrsenumb('');
            setSection('');
          }}
          onFocus={() => setShowCourseResults(true)}
          placeholder="Search by course name, subject, or number..."
          autoComplete="off"
        />
        <Form.Text className="text-muted">
          Search across all terms. Choosing a result selects its term and
          course.
        </Form.Text>
        {showCourseResults && !selectedCourseKey && courseSearch.trim() && (
          <div className="list-group mt-2">
            {matchingCourseChoices.length > 0 ? (
              matchingCourseChoices.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  className="list-group-item list-group-item-action"
                  onClick={() => selectCourse(choice)}
                >
                  <span className="d-block fw-semibold">
                    {choice.subjcode} {formatCourseNumber(choice.crsenumb)} -{' '}
                    {choice.courseName}
                  </span>
                  <span className="d-block small text-muted">
                    {courseChoiceTermLabel(choice, classOptions)}
                  </span>
                </button>
              ))
            ) : (
              <div className="list-group-item text-muted">
                No matching courses found.
              </div>
            )}
          </div>
        )}
      </Form.Group>

      <Row>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="noteYear">
            <Form.Label>Year</Form.Label>
            <Form.Select
              name="year"
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                setSemesterCode('');
                setTermCode('');
                setSubjcode('');
                setCrsenumb('');
                setSection('');
                clearCourseSearch();
              }}
              required
            >
              <option value="">Select year</option>
              {years.map((value) => (
                <option key={value} value={value}>
                  {formatSectionNumber(value)}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="noteSemester">
            <Form.Label>Semester</Form.Label>
            <Form.Select
              value={semesterCode}
              onChange={(event) => {
                setSemesterCode(event.target.value);
                setTermCode('');
                setSubjcode('');
                setCrsenumb('');
                setSection('');
                clearCourseSearch();
              }}
              disabled={!year}
              required
            >
              <option value="">Select semester</option>
              {semesters.map((value) => (
                <option key={value} value={value}>
                  {formatSemesterName(value)} {year}
                </option>
              ))}
            </Form.Select>
            <input
              type="hidden"
              name="semester"
              value={
                semesterCode && year
                  ? `${formatSemesterName(semesterCode)} ${year}`
                  : ''
              }
            />
          </Form.Group>
        </Col>
      </Row>

      {termCodes.length > 1 && (
        <Form.Group className="mb-3" controlId="noteTerm">
          <Form.Label>Term</Form.Label>
          <Form.Select
            value={selectedTermCode}
            onChange={(event) => {
              setTermCode(event.target.value);
              setSubjcode('');
              setCrsenumb('');
              setSection('');
              clearCourseSearch();
            }}
          >
            {termCodes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      )}

      <Row>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="noteSubjcode">
            <Form.Label>Subject Code</Form.Label>
            <Form.Select
              name="subjcode"
              value={subjcode}
              onChange={(event) => {
                setSubjcode(event.target.value);
                setCrsenumb('');
                setSection('');
                clearCourseSearch();
              }}
              disabled={!selectedTermCode}
              required
            >
              <option value="">Select subject</option>
              {subjectCodes.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="noteCrsenumb">
            <Form.Label>Course Number</Form.Label>
            <Form.Select
              name="crsenumb"
              value={crsenumb}
              onChange={(event) => {
                setCrsenumb(event.target.value);
                setSection('');
                clearCourseSearch();
              }}
              disabled={!subjcode}
              required
            >
              <option value="">Select course number</option>
              {courseNumbers.map((value) => (
                <option key={value} value={value}>
                  {formatCourseNumber(value)}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="noteSection">
            <Form.Label>Section</Form.Label>
            <Form.Select
              name="section"
              value={section}
              onChange={(event) => setSection(event.target.value)}
              disabled={!crsenumb}
              required
            >
              <option value="">Select section</option>
              {uniqueSorted(matchingSections.map((item) => item.seqnumb)).map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>

      <Row>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="noteInstructor">
            <Form.Label>Instructor</Form.Label>
            <div className="form-control-plaintext" aria-live="polite">
              {instructor || (
                <span className="text-muted">Select a section</span>
              )}
            </div>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="noteDate">
            <Form.Label>Date</Form.Label>
            <Form.Select
              name="noteDate"
              value={selectedNoteDate}
              onChange={(event) => setNoteDate(event.target.value)}
              disabled={!selectedSection}
              required
            >
              <option value="">
                {selectedSection
                  ? allowedDates.length > 0
                    ? 'Select date taken'
                    : 'No schedule dates available'
                  : 'Select a section first'}
              </option>
              {allowedDates.map((date) => (
                <option key={date} value={date}>
                  {new Intl.DateTimeFormat('en-US', {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    timeZone: 'UTC',
                  }).format(new Date(`${date}T00:00:00.000Z`))}
                </option>
              ))}
            </Form.Select>
            {selectedSection && allowedDates.length === 0 && (
              <Form.Text className="text-muted">
                No schedule dates are available for this section.
              </Form.Text>
            )}
          </Form.Group>
        </Col>
      </Row>
    </>
  );
};

export default ClassOfferingFields;
