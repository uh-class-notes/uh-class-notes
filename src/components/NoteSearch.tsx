'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type NoteSearchProps = {
  combined?: boolean;
};

const NoteSearch = ({ combined = false }: NoteSearchProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const paramName = combined ? 'search' : 'course';
  const currentQuery = searchParams.get(paramName) ?? '';
  const [query, setQuery] = useState(currentQuery);

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery === currentQuery) return;

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (normalizedQuery) {
        params.set(paramName, normalizedQuery);
      } else {
        params.delete(paramName);
      }
      const nextQuery = params.toString();
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
    }, 300);
    return () => clearTimeout(timeout);
  }, [currentQuery, paramName, pathname, query, router, searchParams]);

  return (
    <input
      type="text"
      placeholder={combined ? 'Search by class or professor...' : 'Class name...'}
      aria-label={combined ? 'Search by class or professor' : 'Search for a class'}
      className="form-control mb-0"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
    />
  );
};

export default NoteSearch;
