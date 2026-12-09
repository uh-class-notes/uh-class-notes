'use client';

import { useState, useTransition } from 'react';
import { reportNote } from '@/lib/reportActions';

type ReportButtonProps = {
  noteId: number;
  initialCount: number;
  initialReported: boolean;
  showCount?: boolean;
};

export default function ReportButton({
  noteId,
  initialCount,
  initialReported,
  showCount = false,
}: ReportButtonProps) {
  const [count, setCount] = useState(initialCount);
  const [reported, setReported] = useState(initialReported);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (reported || isPending) return;
    if (!window.confirm('Are you sure you want to report this note?')) return;

    setError('');
    startTransition(async () => {
      try {
        const result = await reportNote(noteId);
        if (!result.success) {
          setError(result.message);
          return;
        }
        setReported(result.reported);
        setCount(result.count);
      } catch {
        setError('Unable to report this note. Please try again.');
      }
    });
  };

  return (
    <div className="d-inline-flex align-items-center gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending || reported}
        className="btn btn-sm btn-link text-decoration-none p-0 text-muted"
        aria-label={reported ? 'Note reported' : 'Report this note'}
        aria-pressed={reported}
      >
        {reported ? 'Reported' : 'Report'}
      </button>
      {showCount && (
        <span className="small text-muted" aria-label={`${count} reports`}>
          {count}
        </span>
      )}
      {error && <span className="small text-danger">{error}</span>}
    </div>
  );
}
