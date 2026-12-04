import Image from 'next/image';
import { PencilSquare } from 'react-bootstrap-icons';
import Link from 'next/link';
import DeleteNoteButton from '@/components/DeleteNoteButton';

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
  return (
    <article className="card h-100 border-dark border-2 position-relative">

      {/* Thumbnail */}
      <div
        className="card-body border border-dark m-1 p-0"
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
          <Image
            src={image}
            alt={title}
            className="card-img"
            width={440}
            height={220}
            unoptimized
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
      </div>

      {/* Note information */}
      <div className="card-footer bg-white border-0">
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

              <DeleteNoteButton noteId={id} title={title} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

export default NoteCard;