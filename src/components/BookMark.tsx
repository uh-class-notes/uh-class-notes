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
  const [error, setError] = useState('');

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const previousBookmarked = bookmarked;
    setError('');

    // optimistic update
    setBookmarked((b) => !b);
    startTransition(async () => {
      try {
        const result = await toggleNoteBookmark(noteId);
        setBookmarked(result.bookmarked);
      } catch (actionError) {
        setBookmarked(previousBookmarked); // rollback
        setError(
          actionError instanceof Error
            ? actionError.message
            : 'Could not update bookmark.',
        );
      }
    });
  };

  return (
    <span className="d-inline-flex flex-column align-items-center">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className="btn btn-link p-0 text-dark d-inline-flex align-items-center justify-content-center"
        aria-pressed={bookmarked}
        aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark note'}
        title={bookmarked ? 'Remove bookmark' : 'Bookmark note'}
        style={{
          position: 'relative',
          zIndex: 2,
          width: '24px',
          height: '24px',
        }}
      >
        {bookmarked ? (
          <BookmarkFill style={{ width: '16px', height: '16px' }} />
        ) : (
          <Bookmark style={{ width: '16px', height: '16px' }} />
        )}
      </button>
      {error && (
        <span
          className="text-danger text-center"
          role="alert"
          style={{ fontSize: '11px', maxWidth: '120px', overflowWrap: 'anywhere' }}
        >
          {error}
        </span>
      )}
    </span>
  );
}
