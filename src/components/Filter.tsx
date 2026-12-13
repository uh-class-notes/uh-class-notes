'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Bookmark, BookmarkFill, Trash3 } from 'react-bootstrap-icons';
import { formatCourseNumber, formatSectionNumber } from '@/lib/class-format';
import type {
  NoteFilterOptions,
  RegisteredClassSection,
} from '@/lib/noteFilters';
import type {
  NoteClassFilter,
  SavedNoteClassFilter,
} from '@/lib/noteClassFilters';
import {
  getNoteClassFilterValue,
  parseNoteClassFilters,
} from '@/lib/noteClassFilters';
import {
  addSavedNoteClass,
  importSavedNoteClassesFromPdf,
  removeSavedNoteClass,
  updateSavedNoteClassVisibility,
} from '@/lib/savedNoteClassActions';

type NoteFiltersProps = {
  options: NoteFilterOptions;
  horizontal?: boolean;
  classSelection?: boolean;
  savedClasses?: SavedNoteClassFilter[];
  isAuthenticated?: boolean;
};

const NoteFilters = ({
  options,
  horizontal = false,
  classSelection = false,
  savedClasses = [],
  isAuthenticated = false,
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
  const parsedSelectedClasses = parseNoteClassFilters(selectedClasses);
  const savedClassEntries = isAuthenticated
    ? savedClasses
    : parsedSelectedClasses.map((savedClass) => ({
        ...savedClass,
        id: null,
        showInNotes: !hiddenClassSet.has(getNoteClassFilterValue(savedClass)),
      }));
  const [draftYear, setDraftYear] = useState(initialYear);
  const [draftSemester, setDraftSemester] = useState(semester);
  const [draftSubjcode, setDraftSubjcode] = useState(initialSubjcode);
  const [draftCrsenumb, setDraftCrsenumb] = useState(initialCrsenumb);
  const [draftSection, setDraftSection] = useState(initialSection);
  const classPanel =
    searchParams.get('classView') === 'saved' ? 'selected' : 'search';
  const year = classSelection ? draftYear : initialYear;
  const selectedSemester = classSelection ? draftSemester : semester;
  const subjcode = classSelection ? draftSubjcode : initialSubjcode;
  const crsenumb = classSelection ? draftCrsenumb : initialCrsenumb;
  const section = classSelection ? draftSection : initialSection;
  const semestersForYear = options.semesters.filter(
    (option) => option.year === year,
  );
  const registeredClassSections = options.registeredClassSections ?? [];
  const hasAvailableNotes = (
    matches: (classSection: RegisteredClassSection) => boolean,
  ) =>
    registeredClassSections.some(
      (classSection) => classSection.noteCount > 0 && matches(classSection),
    );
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
  const [classActionError, setClassActionError] = useState('');
  const [classImportMessage, setClassImportMessage] = useState('');
  const [isImportingClasses, setIsImportingClasses] = useState(false);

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

  const removeSelectedClass = async (
    value: string,
    savedClassId: number | null,
  ) => {
    setClassActionError('');
    if (savedClassId !== null) {
      try {
        const result = await removeSavedNoteClass(savedClassId);
        if (!result.success) {
          setClassActionError(result.message);
          return;
        }
        router.refresh();
      } catch (error) {
        console.error('Failed to remove saved class:', error);
        setClassActionError(
          'Could not remove this saved class. Please try again or contact support.',
        );
      }
      return;
    }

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

  const addDraftClass = async () => {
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

    setClassActionError('');
    if (isAuthenticated) {
      try {
        const result = await addSavedNoteClass({
          year,
          semester: selectedSemester,
          subjcode,
          crsenumb,
          section,
        });
        if (!result.success) {
          setClassActionError(result.message);
          return;
        }
      } catch (error) {
        console.error('Failed to add saved class:', error);
        setClassActionError(
          'Could not save this class. Please try again or contact support.',
        );
        return;
      }
      const params = new URLSearchParams(searchParams.toString());
      for (const key of [
        'year',
        'semester',
        'subjcode',
        'crsenumb',
        'section',
        'classes',
        'hiddenClasses',
      ]) {
        params.delete(key);
      }
      params.set('classView', 'saved');
      router.replace(`${pathname}?${params.toString()}`);
    } else {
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
      for (const key of [
        'year',
        'semester',
        'subjcode',
        'crsenumb',
        'section',
      ]) {
        params.delete(key);
      }
      params.set('classView', 'saved');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    }

    setDraftYear('');
    setDraftSemester('');
    setDraftSubjcode('');
    setDraftCrsenumb('');
    setDraftSection('');
  };

  const classLabel = (selectedClass: NoteClassFilter) =>
    `${selectedClass.year} ${selectedClass.semester} - ${selectedClass.subjcode} ${formatCourseNumber(selectedClass.crsenumb)}, Section ${formatSectionNumber(selectedClass.section)}`;

  const setSavedClassVisibility = async (
    savedClassId: number,
    showInNotes: boolean,
  ) => {
    setClassActionError('');
    const result = await updateSavedNoteClassVisibility(
      savedClassId,
      showInNotes,
    );
    if (!result.success) {
      setClassActionError(result.message);
      return;
    }
    router.refresh();
  };


  return (
    <>
      <h4 className={horizontal ? 'mb-2' : 'pt-2'}>
        {classSelection ? 'Classes' : 'Filter By:'}
      </h4>
      {classActionError && (
        <p className="small text-danger" role="alert">
          {classActionError}
        </p>
      )}

      {classSelection && (
        <div
          className="btn-group w-100 mb-3"
            role="group"
            aria-label="Class filter view"
          >
          <Button
            type="button"
            size="sm"
            variant={classPanel === 'search' ? 'green' : 'outline-green'}
            aria-pressed={classPanel === 'search'}
            onClick={() => updateParams({ classView: 'search' })}
          >
            Search
          </Button>
          <Button
            type="button"
            size="sm"
            variant={classPanel === 'selected' ? 'green' : 'outline-green'}
            aria-pressed={classPanel === 'selected'}
            onClick={() => updateParams({ classView: 'saved' })}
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
                  {classSelection &&
                    hasAvailableNotes(
                      (classSection) =>
                        classSection.subjcode === option &&
                        (!year || classSection.year === year) &&
                        (!selectedSemester ||
                          classSection.semester === selectedSemester),
                    ) &&
                    ' - Notes available'}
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
                  {classSelection &&
                    hasAvailableNotes(
                      (classSection) =>
                        classSection.subjcode === subjcode &&
                        classSection.crsenumb === course.crsenumb &&
                        (!year || classSection.year === year) &&
                        (!selectedSemester ||
                          classSection.semester === selectedSemester),
                    ) &&
                    ' - Notes available'}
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
              {availableSections.map((option) => {
                const noteCount = classSelection
                  ? classSectionsForSelection.find(
                      (registeredSection) =>
                        registeredSection.subjcode === subjcode &&
                        registeredSection.crsenumb === crsenumb &&
                        registeredSection.section === option.section,
                    )?.noteCount
                  : undefined;

                return (
                  <option key={option.section} value={option.section}>
                    {formatSectionNumber(option.section)}
                    {noteCount !== undefined &&
                      noteCount > 0 &&
                      ' - Notes available'}
                  </option>
                );
              })}
            </select>
          </div>

          {classSelection && (
            <div className={`d-flex gap-2 ${horizontal ? 'col-12' : 'mb-3'}`}>
              <button
                className="btn btn-outline-green btn-sm flex-fill"
                type="button"
                onClick={() =>
                  updateParams({
                    classView: 'search',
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
                className="btn btn-green btn-sm flex-fill"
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
          <details className="mb-3 border border-success rounded bg-white">
            <summary
              className="px-3 py-2 fw-semibold text-success"
              style={{ cursor: 'pointer' }}
            >
              Import classes from PDF
            </summary>
            <form
              className="px-3 pb-3"
              onSubmit={async (event) => {
              event.preventDefault();
              const input = event.currentTarget.elements.namedItem('schedulePdf') as HTMLInputElement;
              const file = input.files?.[0];
              if (!file) {
                setClassActionError('Choose a PDF registration file.');
                return;
              }

              setClassActionError('');
              setClassImportMessage('');
              setIsImportingClasses(true);
              const formData = new FormData();
              formData.set('schedulePdf', file);

              try {
                const result = await importSavedNoteClassesFromPdf(formData);
                if (!result.success) {
                  setClassActionError(result.message);
                  return;
                }

                if (!isAuthenticated) {
                  const params = new URLSearchParams(searchParams.toString());
                  params.delete('classes');
                  params.delete('hiddenClasses');
                  params.set('classView', 'saved');
                  for (const selection of result.selections) {
                    params.append('classes', getNoteClassFilterValue(selection));
                  }
                  const query = params.toString();
                  router.replace(query ? `${pathname}?${query}` : pathname);
                } else {
                  router.refresh();
                }
                setClassImportMessage(result.message);
              } catch {
                setClassActionError('Unable to import classes from this PDF.');
              } finally {
                setIsImportingClasses(false);
                input.value = '';
              }
            }}
          >
              <label className="form-label small" htmlFor="saved-class-pdf">
              Upload registration PDF
            </label>
            <input
              id="saved-class-pdf"
              name="schedulePdf"
              type="file"
              accept="application/pdf,.pdf"
              className="form-control form-control-sm mb-2"
              disabled={isImportingClasses}
            />
            <button
              className="btn btn-outline-green btn-sm w-100"
              type="submit"
              disabled={isImportingClasses}
            >
              {isImportingClasses ? 'Importing...' : 'Add classes from PDF'}
              </button>
            </form>
          </details>
          {classImportMessage && (
            <p className="small text-success" role="status">
              {classImportMessage}
            </p>
          )}
          <legend className="fs-6 mb-2">Saved classes</legend>
          {savedClassEntries.length > 0 ? (
            <ul className="list-unstyled d-grid gap-2 mb-0">
              {savedClassEntries.map((selectedClass, index) => {
                const value = getNoteClassFilterValue(selectedClass);
                const checkboxId = `display-class-${index}`;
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
                        id={checkboxId}
                        type="checkbox"
                        checked={selectedClass.showInNotes}
                        onChange={(event) => {
                          const showInNotes = event.target.checked;
                          if (selectedClass.id !== null) {
                            void setSavedClassVisibility(
                              selectedClass.id,
                              showInNotes,
                            );
                          } else {
                            updateClassVisibility(value, showInNotes);
                          }
                        }}
                      />
                      <label
                        className="form-check-label lh-sm text-break"
                        htmlFor={checkboxId}
                      >
                        <span
                          className="d-block fw-semibold"
                          style={{ fontSize: '0.8rem' }}
                        >
                          {selectedClass.subjcode}{' '}
                          {formatCourseNumber(selectedClass.crsenumb)} ·{' '}
                          {formatSectionNumber(selectedClass.section)}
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
                      onClick={() =>
                        void removeSelectedClass(value, selectedClass.id)
                      }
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
          {!isAuthenticated && (
            <p className="small text-muted mt-2 mb-0">
              Sign in to keep saved classes on your account.
            </p>
          )}
        </fieldset>
      )}

    </>
  );
};

export const NoteSort = ({ count }: { count?: number }) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sortBy = searchParams.get('sort') === 'upvotes' ? 'upvotes' : 'time';
  const bookmarked = searchParams.get('bookmarked') === 'true';

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.replace(`${pathname}?${params.toString()}`);
  };

  const updateSort = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', value);
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
      {typeof count === 'number' && (
        <span className="text-muted small">
          {count} {count === 1 ? 'note' : 'notes'}
        </span>
      )}
      <div className="d-flex align-items-center gap-2 ms-auto">
        <Button
          type="button"
          size="sm"
          variant={bookmarked ? 'green' : 'outline-green'}
          aria-pressed={bookmarked}
          title={bookmarked ? 'Show all notes' : 'Show bookmarked notes'}
          onClick={() => updateParam('bookmarked', bookmarked ? '' : 'true')}
        >
          {bookmarked ? <BookmarkFill /> : <Bookmark />}
          <span className="ms-2">Bookmarks</span>
        </Button>
        <label className="form-label mb-0 text-nowrap" htmlFor="note-sort">
          Sort by
        </label>
        <select
          id="note-sort"
          aria-label="Sort by"
          className="form-select form-select-sm"
          style={{ width: '12rem' }}
          value={sortBy}
          onChange={(event) => updateSort(event.target.value)}
        >
          <option value="time">Newest first</option>
          <option value="upvotes">Most upvotes</option>
        </select>
      </div>
    </div>
  );
};

export default NoteFilters;
