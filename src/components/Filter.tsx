"use client";

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatCourseNumber } from '@/lib/class-format';
import type { NoteFilterOptions } from '@/lib/noteFilters';

type NoteFiltersProps = {
  options: NoteFilterOptions;
  showExtras?: boolean;
  horizontal?: boolean;
};

const NoteFilters = ({
  options,
  showExtras = false,
  horizontal = false,
}: NoteFiltersProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const storedSemester = searchParams.get('semester') ?? '';
  const legacySemester = /^(.+)\s+(\d{4})$/.exec(storedSemester);
  const semester = legacySemester?.[1] ?? storedSemester;
  const year =
    searchParams.get('year') ?? (legacySemester ? legacySemester[2] : '');
  const subjcode = searchParams.get('subjcode') ?? '';
  const crsenumb =
    subjcode && searchParams.get('crsenumb')
      ? searchParams.get('crsenumb')!
      : '';
  const section =
    subjcode && crsenumb && searchParams.get('section')
      ? searchParams.get('section')!
      : '';
  const semestersForYear = options.semesters.filter(
    (option) => option.year === year,
  );
  const controlClass = horizontal ? 'col-12 col-sm-6 col-lg' : 'mb-3';
  const selectClass = horizontal
    ? 'form-select form-select-sm'
    : 'form-select';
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

  // Debounce professor input
  useEffect(() => {
    const timeout = setTimeout(() => {
      updateParams({ professor: professor.trim() });
    }, 300);
    return () => clearTimeout(timeout);
  }, [professor]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <h4 className={horizontal ? 'mb-2' : 'pt-2'}>Filter By:</h4>

      <div className={horizontal ? 'row g-3' : undefined}>
        <div className={controlClass}>
          <select
            id="note-filter-year"
            aria-label="Year"
            className={selectClass}
            value={year}
            onChange={(event) =>
              updateParams({ year: event.target.value, semester: '' })
            }
          >
            <option value="">Year</option>
            {options.years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className={controlClass}>
          <select
            id="note-filter-semester"
            aria-label="Semester"
            className={selectClass}
            value={semester}
            disabled={!year}
            onChange={(event) =>
              updateParams({ semester: event.target.value })
            }
          >
            <option value="">Semester</option>
            {semestersForYear.map((option) => (
              <option key={option.semester} value={option.semester}>
                {option.semester}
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
            onChange={(event) =>
              updateParams({
                subjcode: event.target.value,
                crsenumb: '',
                section: '',
              })
            }
          >
            <option value="">Subject Code</option>
            {options.subjcodes.map((option) => (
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
            onChange={(event) =>
              updateParams({ crsenumb: event.target.value, section: '' })
            }
          >
            <option value="">Course Number</option>
            {options.courses
              .filter((course) => course.subjcode === subjcode)
              .map((course) => (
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
            onChange={(event) => updateParams({ section: event.target.value })}
          >
            <option value="">Section</option>
            {options.sections
              .filter(
                (option) =>
                  option.subjcode === subjcode &&
                  option.crsenumb === crsenumb,
              )
              .map((option) => (
                <option key={option.section} value={option.section}>
                  {option.section}
                </option>
              ))}
          </select>
        </div>
      </div>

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
