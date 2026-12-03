'use client';

import { useState } from 'react';
import { Card, Button } from 'react-bootstrap';
import { PencilSquare, Trash3 } from 'react-bootstrap-icons';
import Link from 'next/link';
import { deleteNote } from '@/lib/noteActions';

type NoteCardProps = {
  id: number;
  title: string;
  description: string;
  author: string;
  course: string;
  semester: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  image?: string | null;
  showActions?: boolean;
};

const NoteCard = ({
  id,
  title,
  description,
  author,
  course,
  semester,
  visibility,
  image,
  showActions = true,
}: NoteCardProps) => {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this note?',
    );

    if (!confirmed) return;

    setIsDeleting(true);

    try {
      await deleteNote(id);
    } catch {
      window.alert('Failed to delete the note.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card className="h-100 border-dark border-2 position-relative">

      {/* Thumbnail */}
      <Card.Body
        className="border border-dark m-1 p-0"
        style={{
          height: '220px',
          flex: '0 0 220px',
          overflow: 'hidden',
          backgroundColor: '#f8f9fa',
        }}
      >
        <Link
          href={`/notes/${id}`}
          className="stretched-link text-dark text-decoration-none"
          aria-label={`View ${title}`}
        />

        {image ? (
          <Card.Img
            src={image}
            alt={title}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top',
            }}
          />
        ) : (
          <div
            className="p-3"
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontSize: '14px',
            }}
          >
            {description || 'No preview available'}
          </div>
        )}
      </Card.Body>

      {/* Note information */}
      <Card.Footer className="bg-white border-0">
        <div className="d-flex justify-content-between align-items-end">
          <div>
            <div className="fw-bold fs-5 mb-2">
              {title}
            </div>
            <div>{author}</div>
            <div>{course}</div>
            <div>{semester}</div>
            {visibility && (
              <div className="text-muted">
                {visibility === 'PUBLIC' ? 'Public' : 'Private'}
              </div>
            )}
          </div>

          {/* Edit and delete buttons */}
          {showActions && (
            <div
              className="d-flex flex-column text-end position-relative"
              style={{ zIndex: 2 }}
            >
              <Link href={`/notes/${id}/edit`}>
                <PencilSquare />
              </Link>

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
            </div>
          )}
        </div>
      </Card.Footer>
    </Card>
  );
};

export default NoteCard;