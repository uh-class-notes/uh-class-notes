'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NoteSearch = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCourse = searchParams.get('course') ?? '';
  const [query, setQuery] = useState(currentCourse);

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery === currentCourse) return;

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (normalizedQuery) {
        params.set('course', normalizedQuery);
      } else {
        params.delete('course');
      }
      const nextQuery = params.toString();
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
    }, 300);
    return () => clearTimeout(timeout);
  }, [currentCourse, pathname, query, router, searchParams]);

  return (
    <input
      type="text"
      placeholder="Class name..."
      className="form-control mb-4"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
    />
  );
};

export default NoteSearch;
