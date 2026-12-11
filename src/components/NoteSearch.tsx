'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type NoteSearchProps = {
  includeProfessor?: boolean;
};

const NoteSearch = ({ includeProfessor = false }: NoteSearchProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const classSearch = searchParams.get('course') ?? '';
  const professorSearch = searchParams.get('professor') ?? '';
  const [classQuery, setClassQuery] = useState(classSearch);
  const [professorQuery, setProfessorQuery] = useState(professorSearch);

  useEffect(() => {
    const normalizedClassQuery = classQuery.trim();
    const normalizedProfessorQuery = professorQuery.trim();
    const classChanged = normalizedClassQuery !== classSearch;
    const professorChanged =
      includeProfessor && normalizedProfessorQuery !== professorSearch;
    if (!classChanged && !professorChanged) return;

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (normalizedClassQuery) {
        params.set('course', normalizedClassQuery);
      } else {
        params.delete('course');
      }
      if (includeProfessor) {
        if (normalizedProfessorQuery) {
          params.set('professor', normalizedProfessorQuery);
        } else {
          params.delete('professor');
        }
      }
      const nextQuery = params.toString();
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
    }, 300);
    return () => clearTimeout(timeout);
  }, [
    classQuery,
    classSearch,
    includeProfessor,
    pathname,
    professorQuery,
    professorSearch,
    router,
    searchParams,
  ]);

  const classInput = (
    <>
      <label htmlFor="note-class-search" className="form-label">
        Search for a class
      </label>
      <input
        id="note-class-search"
        type="text"
        placeholder="Class name..."
        className="form-control mb-0"
        value={classQuery}
        onChange={(event) => setClassQuery(event.target.value)}
      />
    </>
  );

  if (!includeProfessor) return classInput;

  return (
    <div className="row g-3">
      <div className="col-md-6">{classInput}</div>
      <div className="col-md-6">
        <label htmlFor="note-professor-search" className="form-label">
          Search by professor
        </label>
        <input
          id="note-professor-search"
          type="text"
          placeholder="Professor name..."
          className="form-control mb-0"
          value={professorQuery}
          onChange={(event) => setProfessorQuery(event.target.value)}
        />
      </div>
    </div>
  );
};

export default NoteSearch;
