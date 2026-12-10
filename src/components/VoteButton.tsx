'use client';

import { useState, useTransition } from 'react';
import { Heart, HeartFill } from 'react-bootstrap-icons';
import { setNoteVote } from '@/lib/voteActions';

type NoteVoteButtonProps = {
  noteId: number;
  initialCount: number;
  initialVoted: boolean;
};

export default function NoteVoteButton({
  noteId,
  initialCount,
  initialVoted,
}: NoteVoteButtonProps) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(initialVoted);
  const [isPending, startTransition] = useTransition();

  const handleClick = (e: React.MouseEvent) => {
    // Prevent the stretched-link on the card from navigating
    e.preventDefault();
    e.stopPropagation();

    // Optimistic update
    const previousCount = count;
    const nextVoted = !voted;
    setVoted(nextVoted);
    setCount((c) => c + (nextVoted ? 1 : -1));

    startTransition(async () => {
      try {
        const result = await setNoteVote(noteId, nextVoted);
        setVoted(result.voted);
        setCount(result.count);
      } catch (err) {
        setVoted(voted);
        setCount(previousCount);
        console.error(err);
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="btn btn-sm btn-link text-decoration-none p-0 d-inline-flex align-items-center justify-content-center"
      style={{
        zIndex: 2,
        position: 'relative',
        minWidth: '24px',
        height: '24px',
        gap: '2px',
        color: 'var(--nat-btn-primary-bg)',
      }}
      aria-pressed={voted}
      aria-label={voted ? 'Remove vote' : 'Upvote this note'}
    >
      {voted ? (
        <HeartFill
          style={{
            width: '16px',
            height: '16px',
            color: 'var(--nat-btn-primary-bg)',
          }}
        />
      ) : (
        <Heart
          style={{
            width: '16px',
            height: '16px',
            color: 'var(--nat-btn-primary-bg)',
          }}
        />
      )}
      {count}
    </button>
  );
}
