"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type NoteFiltersProps = {
  semesters: string[];
};

const NoteFilters = ({ semesters }: NoteFiltersProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [semester, setSemester] = useState(searchParams.get('semester') ?? '');
  const [professor, setProfessor] = useState(
    searchParams.get('professor') ?? '',
  );
  const [bookmarked, setBookmarked] = useState(
    searchParams.get('bookmarked') === 'true',
  );

  // Declared before any effect/function that references it.
  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.replace(`/notes?${params.toString()}`);
  };

  // Debounce professor input
  useEffect(() => {
    const timeout = setTimeout(() => {
      updateParam('professor', professor.trim());
    }, 300);
    return () => clearTimeout(timeout);
  }, [professor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Semester changes apply immediately
  const handleSemesterChange = (value: string) => {
    setSemester(value);
    updateParam('semester', value);
  };

  const handleBookmarkedChange = (checked: boolean) => {
    setBookmarked(checked);
    updateParam('bookmarked', checked ? 'true' : '');
  };

  return (
    <>
      <h4 className="pt-2">Sort By:</h4>

      <select
        className="form-control mb-4"
        value={semester}
        onChange={(e) => handleSemesterChange(e.target.value)}
      >
        <option value="">All semesters</option>
        {semesters.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <input
        type="text"
        placeholder="Search by professor..."
        className="form-control mb-4"
        value={professor}
        onChange={(e) => setProfessor(e.target.value)}
      />

      <div className="form-check mb-4">
        <input
          type="checkbox"
          className="form-check-input"
          id="bookmarked"
          checked={bookmarked}
          onChange={(e) => handleBookmarkedChange(e.target.checked)}
        />
        <label className="form-check-label" htmlFor="bookmarked">
          Bookmarked
        </label>
      </div>
    </>
  );
};

export default NoteFilters;
