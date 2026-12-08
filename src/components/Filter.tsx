'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { Trash3 } from 'react-bootstrap-icons';
import { formatCourseNumber } from '@/lib/class-format';
import type { NoteFilterOptions } from '@/lib/noteFilters';
import {
  getNoteClassFilterValue,
  parseNoteClassFilters,
} from '@/lib/noteClassFilters';

type NoteFiltersProps = {
  options: NoteFilterOptions;
  showExtras?: boolean;
  horizontal?: boolean;
  classSelection?: boolean;
};

const NoteFilters = ({
  options,
  showExtras = false,
  horizontal = false,
  classSelection = false,
}: NoteFiltersProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const storedSemester = searchParams.get('semester') ?? '';
  const legacySemester = /^(.+)\s+(\d{4})$/.exec(storedSemester);
  const semester = legacySemester?.[1] ?? storedSemester;
  const initialYear =
    searchParams.get('year') ?? (legacySemester ? legacySemester[2] : '');
  const initialSubjcode = searchParams.get('subjcode') ?? '';
  const initialCrsenumb =
    initialSubjcode && searchParams.get('crsenumb')
      ? searchParams.get('crsenumb')!
      : '';
  const initialSection =
    initialSubjcode && initialCrsenumb && searchParams.get('section')
      ? searchParams.get('section')!
      : '';
  const selectedClasses = searchParams.getAll('classes');
  const hiddenClasses = searchParams.getAll('hiddenClasses');
  const hiddenClassSet = new Set(hiddenClasses);
  const queryString = searchParams.toString();
  const currentProfessor = searchParams.get('professor') ?? '';
  const parsedSelectedClasses = parseNoteClassFilters(selectedClasses);
  const [draftYear, setDraftYear] = useState(initialYear);
  const [draftSemester, setDraftSemester] = useState(semester);
  const [draftSubjcode, setDraftSubjcode] = useState(initialSubjcode);
  const [draftCrsenumb, setDraftCrsenumb] = useState(initialCrsenumb);
  const [draftSection, setDraftSection] = useState(initialSection);
  const [classPanel, setClassPanel] = useState<'search' | 'selected'>('search');
  const year = classSelection ? draftYear : initialYear;
  const selectedSemester = classSelection ? draftSemester : semester;
  const subjcode = classSelection ? draftSubjcode : initialSubjcode;
  const crsenumb = classSelection ? draftCrsenumb : initialCrsenumb;
  const section = classSelection ? draftSection : initialSection;
  const semestersForYear = options.semesters.filter(
    (option) => option.year === year,
  );
  const registeredClassSections = options.registeredClassSections ?? [];
  const registeredYears = [
    ...new Set(registeredClassSections.map((option) => option.year)),
  ].sort((a, b) => Number(b) - Number(a));
  const registeredSemesters = [
    ...new Set(
      registeredClassSections
        .filter((option) => option.year === year)
        .map((option) => option.semester),
    ),
  ].sort();
  const classSectionsForSelection = registeredClassSections.filter(
    (option) =>
      (!year || option.year === year) &&
      (!selectedSemester || option.semester === selectedSemester),
  );
  const availableSubjcodes = classSelection
    ? [
        ...new Set(registeredClassSections.map((option) => option.subjcode)),
      ].sort()
    : options.subjcodes;
  const availableCourses = classSelection
    ? [
        ...new Map(
          classSectionsForSelection
            .filter((option) => option.subjcode === subjcode)
            .map((option) => [option.crsenumb, option]),
        ).values(),
      ]
    : options.courses.filter((option) => option.subjcode === subjcode);
  const availableSections = classSelection
    ? [
        ...new Map(
          classSectionsForSelection
            .filter(
              (option) =>
                option.subjcode === subjcode && option.crsenumb === crsenumb,
            )
            .map((option) => [option.section, option]),
        ).values(),
      ]
    : options.sections.filter(
        (option) =>
          option.subjcode === subjcode && option.crsenumb === crsenumb,
      );
  const controlClass = horizontal ? 'col-12 col-sm-6 col-lg' : 'mb-3';
  const selectClass = horizontal ? 'form-select form-select-sm' : 'form-select';
  const [professor, setProfessor] = useState(
    searchParams.get('professor') ?? '',
  );
  const [bookmarked, setBookmarked] = useState(
    searchParams.get('bookmarked') === 'true',
  );

  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());

    if (legacySemester) {
      params.set('semester', legacySemester[1]);
      if (!params.has('year')) params.set('year', legacySemester[2]);
    }

    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const updateClassVisibility = (value: string, visible: boolean) => {
    const params = new URLSearchParams(searchParams.toString());
    const hidden = new Set(params.getAll('hiddenClasses'));
    if (visible) {
      hidden.delete(value);
    } else {
      hidden.add(value);
    }
    params.delete('hiddenClasses');
    for (const hiddenClass of hidden) {
      params.append('hiddenClasses', hiddenClass);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const removeSelectedClass = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const classes = params
      .getAll('classes')
      .filter((selectedClass) => selectedClass !== value);
    const hidden = params
      .getAll('hiddenClasses')
      .filter((hiddenClass) => hiddenClass !== value);
    params.delete('classes');
    params.delete('hiddenClasses');
    for (const selectedClass of classes) {
      params.append('classes', selectedClass);
    }
    for (const hiddenClass of hidden) {
      params.append('hiddenClasses', hiddenClass);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const addDraftClass = () => {
    const value = getNoteClassFilterValue({
      year,
      semester: selectedSemester,
      subjcode,
      crsenumb,
      section,
    });
    const isAvailable = registeredClassSections.some(
      (option) =>
        JSON.stringify([
          option.year,
          option.semester,
          option.subjcode,
          option.crsenumb,
          option.section,
        ]) === value,
    );
    if (!isAvailable) return;

    const params = new URLSearchParams(searchParams.toString());
    const classes = new Set(params.getAll('classes'));
    const alreadyAdded = classes.has(value);
    classes.add(value);
    params.delete('classes');
    for (const selectedClass of classes) {
      params.append('classes', selectedClass);
    }
    if (!alreadyAdded) {
      const hidden = params
        .getAll('hiddenClasses')
        .filter((hiddenClass) => hiddenClass !== value);
      params.delete('hiddenClasses');
      for (const hiddenClass of hidden) {
        params.append('hiddenClasses', hiddenClass);
      }
    }
    for (const key of ['year', 'semester', 'subjcode', 'crsenumb', 'section']) {
      params.delete(key);
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
    setDraftYear('');
    setDraftSemester('');
    setDraftSubjcode('');
    setDraftCrsenumb('');
    setDraftSection('');
    setClassPanel('selected');
  };

  const classLabel = (selectedClass: (typeof parsedSelectedClasses)[number]) =>
    `${selectedClass.year} ${selectedClass.semester} - ${selectedClass.subjcode} ${formatCourseNumber(selectedClass.crsenumb)}, Section ${selectedClass.section}`;

  // Debounce professor input
  useEffect(() => {
    if (professor.trim() === currentProfessor) return;

    const timeout = setTimeout(() => {
      updateParams({ professor: professor.trim() });
    }, 300);
    return () => clearTimeout(timeout);
  }, [professor, currentProfessor, queryString]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <h4 className={horizontal ? 'mb-2' : 'pt-2'}>
        {classSelection ? 'Classes' : 'Filter By:'}
      </h4>

      {classSelection && (
        <div
          className="btn-group w-100 mb-3"
          role="group"
          aria-label="Class filter view"
        >
          <Button
            type="button"
            size="sm"
            variant={classPanel === 'search' ? 'primary' : 'outline-primary'}
            aria-pressed={classPanel === 'search'}
            onClick={() => setClassPanel('search')}
          >
            Search
          </Button>
          <Button
            type="button"
            size="sm"
            variant={classPanel === 'selected' ? 'primary' : 'outline-primary'}
            aria-pressed={classPanel === 'selected'}
            onClick={() => setClassPanel('selected')}
          >
            Saved
          </Button>
        </div>
      )}

      {(!classSelection || classPanel === 'search') && (
        <div className={horizontal ? 'row g-3' : undefined}>
          <div className={controlClass}>
            <select
              id="note-filter-year"
              aria-label="Year"
              className={selectClass}
              value={year}
              onChange={(event) => {
                const value = event.target.value;
                if (classSelection) {
                  setDraftYear(value);
                  setDraftSemester('');
                  setDraftCrsenumb('');
                  setDraftSection('');
                } else {
                  updateParams({ year: value, semester: '' });
                }
              }}
            >
              <option value="">Year</option>
              {(classSelection ? registeredYears : options.years).map(
                (option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className={controlClass}>
            <select
              id="note-filter-semester"
              aria-label="Semester"
              className={selectClass}
              value={selectedSemester}
              disabled={!year}
              onChange={(event) => {
                const value = event.target.value;
                if (classSelection) {
                  setDraftSemester(value);
                  setDraftCrsenumb('');
                  setDraftSection('');
                } else {
                  updateParams({ semester: value });
                }
              }}
            >
              <option value="">Semester</option>
              {(classSelection
                ? registeredSemesters
                : semestersForYear.map((option) => option.semester)
              ).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className={controlClass}>
            <select
              id="note-filter-subjcode"
              aria-label="Subject code"
              className={selectClass}
              value={subjcode}
              onChange={(event) => {
                const value = event.target.value;
                if (classSelection) {
                  setDraftSubjcode(value);
                  setDraftCrsenumb('');
                  setDraftSection('');
                } else {
                  updateParams({
                    subjcode: value,
                    crsenumb: '',
                    section: '',
                  });
                }
              }}
            >
              <option value="">Subject Code</option>
              {availableSubjcodes.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className={controlClass}>
            <select
              id="note-filter-crsenumb"
              aria-label="Course number"
              className={selectClass}
              value={crsenumb}
              disabled={!subjcode}
              onChange={(event) => {
                const value = event.target.value;
                if (classSelection) {
                  setDraftCrsenumb(value);
                  setDraftSection('');
                } else {
                  updateParams({ crsenumb: value, section: '' });
                }
              }}
            >
              <option value="">Course Number</option>
              {availableCourses.map((course) => (
                <option key={course.crsenumb} value={course.crsenumb}>
                  {formatCourseNumber(course.crsenumb)}
                </option>
              ))}
            </select>
          </div>

          <div className={controlClass}>
            <select
              id="note-filter-section"
              aria-label="Section"
              className={selectClass}
              value={section}
              disabled={!subjcode || !crsenumb}
              onChange={(event) => {
                const value = event.target.value;
                if (classSelection) {
                  setDraftSection(value);
                } else {
                  updateParams({ section: value });
                }
              }}
            >
              <option value="">Section</option>
              {availableSections.map((option) => (
                <option key={option.section} value={option.section}>
                  {option.section}
                </option>
              ))}
            </select>
          </div>

          {classSelection && (
            <div className={`d-flex gap-2 ${horizontal ? 'col-12' : 'mb-3'}`}>
              <button
                className="btn btn-outline-primary btn-sm"
                type="button"
                onClick={() =>
                  updateParams({
                    year,
                    semester: selectedSemester,
                    subjcode,
                    crsenumb,
                    section,
                  })
                }
              >
                Display
              </button>
              <button
                className="btn btn-primary btn-sm"
                type="button"
                disabled={
                  !year ||
                  !selectedSemester ||
                  !subjcode ||
                  !crsenumb ||
                  !section
                }
                onClick={addDraftClass}
              >
                Add class
              </button>
            </div>
          )}
        </div>
      )}

      {classSelection && classPanel === 'selected' && (
        <fieldset className="mb-4">
          <legend className="fs-6">Saved classes</legend>
          {parsedSelectedClasses.length > 0 ? (
            <ul className="list-unstyled d-grid gap-2 mb-0">
              {parsedSelectedClasses.map((selectedClass, index) => {
                const value = getNoteClassFilterValue(selectedClass);
                const id = `display-class-${index}`;
                return (
                  <li
                    className="d-flex align-items-start justify-content-between gap-1 rounded border bg-white p-1"
                    key={value}
                  >
                    <div
                      className="form-check mb-0 flex-grow-1"
                      style={{ minWidth: 0 }}
                    >
                      <input
                        className="form-check-input mt-1"
                        id={id}
                        type="checkbox"
                        checked={!hiddenClassSet.has(value)}
                        onChange={(event) =>
                          updateClassVisibility(value, event.target.checked)
                        }
                      />
                      <label
                        className="form-check-label lh-sm text-break"
                        htmlFor={id}
                      >
                        <span
                          className="d-block fw-semibold"
                          style={{ fontSize: '0.8rem' }}
                        >
                          {selectedClass.subjcode}{' '}
                          {formatCourseNumber(selectedClass.crsenumb)} ·{' '}
                          {selectedClass.section}
                        </span>
                        <span
                          className="d-block text-muted"
                          style={{ fontSize: '0.7rem' }}
                        >
                          {selectedClass.semester} {selectedClass.year}
                        </span>
                      </label>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      className="p-0 text-danger flex-shrink-0"
                      aria-label={`Remove ${classLabel(selectedClass)}`}
                      onClick={() => removeSelectedClass(value)}
                    >
                      <Trash3 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mb-0">No classes selected.</p>
          )}
        </fieldset>
      )}

      {showExtras && (
        <>
          <input
            type="text"
            placeholder="Search by professor..."
            aria-label="Search by professor"
            className="form-control mb-4"
            value={professor}
            onChange={(event) => setProfessor(event.target.value)}
          />

          <div className="form-check mb-4">
            <input
              type="checkbox"
              className="form-check-input"
              id="bookmarked"
              checked={bookmarked}
              onChange={(event) => {
                const checked = event.target.checked;
                setBookmarked(checked);
                updateParams({ bookmarked: checked ? 'true' : '' });
              }}
            />
            <label className="form-check-label" htmlFor="bookmarked">
              Bookmarked
            </label>
          </div>
        </>
      )}
    </>
  );
};

export default NoteFilters;
