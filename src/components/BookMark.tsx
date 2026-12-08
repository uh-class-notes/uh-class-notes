"use client";

import { useState, useTransition } from 'react';
import { Bookmark, BookmarkFill } from 'react-bootstrap-icons';
import { toggleNoteBookmark } from '@/lib/bookmarkActions';

type Props = {
  noteId: number;
  initialBookmarked: boolean;
};

export default function BookmarkButton({ noteId, initialBookmarked }: Props) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [isPending, startTransition] = useTransition();

  const handleClick = () => {
    // optimistic update
    setBookmarked((b) => !b);
    startTransition(async () => {
      try {
        const result = await toggleNoteBookmark(noteId);
        setBookmarked(result.bookmarked);
      } catch {
        setBookmarked(initialBookmarked); // rollback
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="btn btn-link p-0 text-dark"
      aria-pressed={bookmarked}
      aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark note'}
      title={bookmarked ? 'Remove bookmark' : 'Bookmark note'}
    >
      {bookmarked ? <BookmarkFill /> : <Bookmark />}
    </button>
  );
}
