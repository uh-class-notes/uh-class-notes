'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-bootstrap';

type NoteAttachmentViewerProps = {
  src: string;
  title: string;
  type: 'image' | 'pdf';
};

const NoteAttachmentViewer = ({
  src,
  title,
  type,
}: NoteAttachmentViewerProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [placeholderHeight, setPlaceholderHeight] = useState(0);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasExpandedRef = useRef(false);

  useEffect(() => {
    if (!isExpanded) {
      if (wasExpandedRef.current) {
        wasExpandedRef.current = false;
        expandButtonRef.current?.focus();
      }
      return;
    }

    wasExpandedRef.current = true;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsExpanded(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded]);

  const expand = () => {
    setPlaceholderHeight(
      surfaceRef.current?.getBoundingClientRect().height ?? 0,
    );
    setIsExpanded(true);
  };

  const mediaClassName = isExpanded
    ? 'note-attachment-viewer__media note-attachment-viewer__media--expanded'
    : 'note-attachment-viewer__media';

  return (
    <div className="note-attachment-viewer mb-4">
      {isExpanded && (
        <div
          aria-hidden="true"
          className="note-attachment-viewer__placeholder"
          style={{ height: placeholderHeight }}
        />
      )}
      <div
        ref={surfaceRef}
        className={`note-attachment-viewer__surface${isExpanded ? ' note-attachment-viewer__surface--expanded' : ''}`}
        role={isExpanded ? 'dialog' : undefined}
        aria-modal={isExpanded ? 'true' : undefined}
        aria-label={isExpanded ? `${title} full-page view` : undefined}
      >
        {isExpanded ? (
          <div className="note-attachment-viewer__toolbar">
            <span>{title}</span>
            <Button
              ref={closeButtonRef}
              type="button"
              variant="light"
              aria-label="Close full-page note"
              onClick={() => setIsExpanded(false)}
            >
              Close
            </Button>
          </div>
        ) : (
          <div className="note-attachment-viewer__controls">
            <Button
              ref={expandButtonRef}
              type="button"
              variant="light"
              aria-label="View note full page"
              onClick={expand}
            >
              Full page
            </Button>
          </div>
        )}
        <div className={mediaClassName}>
          {type === 'pdf' ? (
            <iframe
              src={src}
              title={title}
              className="note-attachment-viewer__pdf border border-dark rounded"
            />
          ) : (
            <img
              src={src}
              alt={title}
              className="note-attachment-viewer__image"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default NoteAttachmentViewer;
