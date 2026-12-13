import Image from 'next/image';
import { FileEarmarkPdf, PencilSquare } from 'react-bootstrap-icons';
import Link from 'next/link';
import DeleteNoteButton from '@/components/DeleteNoteButton';
import VoteButton from '@/components/VoteButton';
import BookMark from '@/components/BookMark';
import ReportButton from '@/components/ReportButton';
import { formatSectionNumber } from '@/lib/class-format';

type NoteCardProps = {
  id: number;
  title: string;
  description: string;
  author: string;
  course: string;
  semester: string;
  section: string | null;
  instructor: string | null;
  noteDate: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  fileName: string | null;
  visibility?: 'PUBLIC' | 'PRIVATE';
  image?: string | null;
  showActions?: boolean;
  showDeleteAction?: boolean;
  voteCount?: number;
  hasVoted?: boolean;
  bookmarked?: boolean;
  showBookmark?: boolean;
  canInteract?: boolean;
  reportCount?: number;
  hasReported?: boolean;
  showReportCount?: boolean;
};

function formatNoteDate(date: Date | null) {
  if (!date) return 'Not recorded';

  return new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

const NoteCard = ({
  id,
  title,
  description,
  author,
  course,
  semester,
  section,
  instructor,
  noteDate,
  createdAt,
  updatedAt,
  fileName,
  visibility,
  image,
  showActions = true,
  showDeleteAction = false,
  voteCount = 0,
  hasVoted = false,
  bookmarked = false,
  showBookmark = true,
  canInteract = true,
  reportCount = 0,
  hasReported = false,
  showReportCount = false,
}: NoteCardProps) => {
  const wasEdited =
    updatedAt !== null &&
    (createdAt === null || updatedAt.getTime() > createdAt.getTime());
  const fileType = fileName?.split('.').pop()?.toUpperCase() ?? 'FILE';
  const isPdf = fileName?.toLowerCase().endsWith('.pdf');

  return (
    <article
      className="card h-100 border-dark border-2 shadow-sm position-relative"
      style={{ borderRadius: '8px' }}
    >
      <div className="card-header bg-white border-0 pb-0">
        <div className="d-flex justify-content-between align-items-center gap-2">
          <div className="text-truncate">
            <span className="fw-semibold">{course}</span>
            <span className="ms-2">{semester}</span>
          </div>
          <span className="text-nowrap">{formatNoteDate(noteDate)}</span>
        </div>
      </div>
      <Link
        href={`/notes/${id}`}
        className="stretched-link text-dark text-decoration-none"
        aria-label={`View ${title}`}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          borderRadius: 'inherit',
          overflow: 'hidden',
        }}
      />
      <div className="d-flex align-items-center justify-content-between gap-2 px-3 pt-2">
        <h2
          className="h5 mb-0"
          style={{ minWidth: 0, overflowWrap: 'anywhere' }}
        >
          {title}
        </h2>
        <div
          className="d-flex align-items-center gap-2 flex-shrink-0 position-relative"
          style={{ zIndex: 2 }}
        >
          {canInteract ? (
            <>
              {showBookmark && (
                <BookMark noteId={id} initialBookmarked={bookmarked} />
              )}
              <VoteButton
                noteId={id}
                initialCount={voteCount}
                initialVoted={hasVoted}
              />
            </>
          ) : (
            <Link
              href="/auth/signin"
              className="small text-nowrap"
              style={{ position: 'relative', zIndex: 2 }}
            >
              Sign in to interact
            </Link>
          )}
        </div>
      </div>

      {/* Thumbnail */}
      <div
        className="card-body border border-dark m-2 p-0"
        style={{
          height: '220px',
          flex: '0 0 220px',
          borderRadius: '6px',
          overflow: 'hidden',
          backgroundColor: '#f8f9fa',
          position: 'relative',
        }}
      >
        {image ? (
          <Image
            src={image}
            alt={isPdf ? `${title} PDF preview` : title}
            className="card-img"
            width={440}
            height={220}
            unoptimized
            loading="lazy"
            style={{
              width: '100%',
              height: '100%',
              objectFit: isPdf ? 'contain' : 'cover',
              objectPosition: isPdf ? 'center' : 'top',
            }}
          />
        ) : isPdf ? (
          <div className="h-100 d-flex flex-column align-items-center justify-content-center gap-2 text-muted">
            <FileEarmarkPdf
              size={40}
              className="text-danger"
              aria-hidden="true"
            />
            <span className="badge text-bg-danger">PDF</span>
            <span className="small">Preview unavailable</span>
          </div>
        ) : (
          <div
            className="p-3"
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontSize: '14px',
            }}
          >
            {fileName && (
              <div>
                <span className="badge text-bg-secondary mb-2">{fileType}</span>
              </div>
            )}
            <div>{description || 'No preview available'}</div>
          </div>
        )}
      </div>

      {/* Note information */}
      <div className="card-footer bg-white border-0">
        <div className="d-flex justify-content-between align-items-end">
          <div>
            {(section || instructor) && (
              <div className="small">
                {[
                  section ? `Section ${formatSectionNumber(section)}` : null,
                  instructor,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
            <div>{`By ${author}`}</div>
            {visibility && (
              <div className="text-muted">
                {visibility === 'PUBLIC' ? 'Public' : 'Private'}
              </div>
            )}
          </div>

          {/* Edit and delete buttons */}
          {(showActions || showDeleteAction) && (
            <div
              className="d-flex flex-column text-end position-relative"
              style={{ zIndex: 2 }}
            >
              {showActions && (
                <Link href={`/notes/${id}/edit`}>
                  <PencilSquare />
                </Link>
              )}

              <DeleteNoteButton noteId={id} title={title} />
            </div>
          )}
        </div>
        <div className="d-flex justify-content-between align-items-center gap-2 mt-2">
          <div className="small text-muted">
            {createdAt
              ? `Posted ${formatNoteDate(createdAt)}`
              : 'Posted date unavailable'}
            {wasEdited && updatedAt
              ? ` · Edited ${formatNoteDate(updatedAt)}`
              : ''}
          </div>
          <div className="position-relative" style={{ zIndex: 2 }}>
            <ReportButton
              noteId={id}
              initialCount={reportCount}
              initialReported={hasReported}
              showCount={showReportCount}
            />
          </div>
        </div>
      </div>
    </article>
  );
};

export default NoteCard;
