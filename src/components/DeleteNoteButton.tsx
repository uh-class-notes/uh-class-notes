'use client';

import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Trash3 } from 'react-bootstrap-icons';
import { deleteNote } from '@/lib/noteActions';

type DeleteNoteButtonProps = {
  noteId: number;
  title: string;
};

const DeleteNoteButton = ({ noteId, title }: DeleteNoteButtonProps) => {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this note?',
    );

    if (!confirmed) return;

    setIsDeleting(true);

    try {
      await deleteNote(noteId);
    } catch {
      window.alert('Failed to delete the note.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Button
      type="button"
      variant="link"
      className="p-0 text-danger"
      onClick={handleDelete}
      disabled={isDeleting}
      aria-label={`Delete ${title}`}
    >
      <Trash3 />
    </Button>
  );
};

export default DeleteNoteButton;
