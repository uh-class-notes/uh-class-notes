'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

const NoteSearch = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('course') ?? '');

  // Debounce updates to the URL
  useEffect(() => {
    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (query.trim()) {
        params.set('course', query.trim());
      } else {
        params.delete('course');
      }
      router.replace(`/notes?${params.toString()}`);
    }, 300);

    return () => clearTimeout(timeout);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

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
