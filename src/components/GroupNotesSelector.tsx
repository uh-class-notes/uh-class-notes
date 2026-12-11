'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Dropdown } from 'react-bootstrap';
import { formatCourseNumber } from '@/lib/class-format';
import { addNotesToGroup, removeNoteFromGroup } from '@/lib/groupActions';

type NoteOption = {
  id: number;
  title: string;
  subjcode: string;
  crsenumb: string;
  semester: string;
  visibility: 'PUBLIC' | 'PRIVATE';
};

type SharedNote = NoteOption & {
  addedById: number;
  addedByEmail: string;
};

type GroupNotesSelectorProps = {
  groupId: number;
  currentUserId: number;
  isGroupOwner: boolean;
  availableNotes: NoteOption[];
  sharedNotes: SharedNote[];
};

const GroupNotesSelector = ({
  groupId,
  currentUserId,
  isGroupOwner,
  availableNotes,
  sharedNotes,
}: GroupNotesSelectorProps) => {
  const router = useRouter();
  const addFormRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<number>>(
    () => new Set(),
  );
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredNotes = availableNotes.filter((note) =>
    [
      note.title,
      note.subjcode,
      formatCourseNumber(note.crsenumb),
      note.semester,
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery),
  );

  async function handleAdd(formData: FormData) {
    setMessage(null);
    const result = await addNotesToGroup(formData);
    setError(!result.success);
    setMessage(result.message);
    if (result.success) {
      addFormRef.current?.reset();
      setSelectedNoteIds(new Set());
      setSearchQuery('');
      setShowPicker(false);
      router.refresh();
    }
  }

  async function handleRemove(formData: FormData) {
    setMessage(null);
    const result = await removeNoteFromGroup(formData);
    setError(!result.success);
    setMessage(result.message);
    if (result.success) router.refresh();
  }

  return (
    <div className="mb-4">
      <Dropdown
        show={showPicker}
        onToggle={(nextShow) => setShowPicker(nextShow)}
        autoClose="outside"
      >
        <Dropdown.Toggle variant="outline-primary">
          Add your notes to this group
        </Dropdown.Toggle>
        <Dropdown.Menu
          className="p-3 shadow"
          style={{
            width: 'min(32rem, calc(100vw - 2rem))',
            maxHeight: 'min(70vh, 36rem)',
            overflowY: 'auto',
          }}
        >
          <p className="text-muted">
            Only notes you select will appear in the group. Adding a private
            note shares it with this group&apos;s members.
          </p>

          {availableNotes.length === 0 ? (
            <p className="mb-0">You have no notes available to add.</p>
          ) : (
            <form ref={addFormRef} action={handleAdd}>
              <input type="hidden" name="groupId" value={groupId} />
              {Array.from(selectedNoteIds, (noteId) => (
                <input
                  key={noteId}
                  type="hidden"
                  name="noteIds"
                  value={noteId}
                />
              ))}
              <label
                className="form-label"
                htmlFor={`group-${groupId}-note-search`}
              >
                Search your notes
              </label>
              <input
                className="form-control mb-2"
                id={`group-${groupId}-note-search`}
                type="search"
                placeholder="Title, class, or semester"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              <div className="small text-muted mb-2" aria-live="polite">
                Showing {filteredNotes.length} of {availableNotes.length} notes
                {selectedNoteIds.size > 0 &&
                  ` · ${selectedNoteIds.size} selected`}
              </div>
              <div className="mb-3">
                {filteredNotes.length === 0 ? (
                  <p className="text-muted mb-0">No notes match your search.</p>
                ) : (
                  filteredNotes.map((note) => (
                    <div className="form-check" key={note.id}>
                      <input
                        className="form-check-input"
                        id={`group-${groupId}-note-${note.id}`}
                        type="checkbox"
                        value={note.id}
                        checked={selectedNoteIds.has(note.id)}
                        onChange={(event) => {
                          setSelectedNoteIds((current) => {
                            const next = new Set(current);
                            if (event.target.checked) next.add(note.id);
                            else next.delete(note.id);
                            return next;
                          });
                        }}
                      />
                      <label
                        className="form-check-label"
                        htmlFor={`group-${groupId}-note-${note.id}`}
                        style={{ overflowWrap: 'anywhere' }}
                      >
                        <span className="fw-semibold">{note.title}</span>
                        <span className="text-muted">
                          {' — '}
                          {note.subjcode} {formatCourseNumber(note.crsenumb)},{' '}
                          {note.semester}
                        </span>
                        {note.visibility === 'PRIVATE' && (
                          <span className="badge text-bg-secondary ms-2">
                            Private
                          </span>
                        )}
                      </label>
                    </div>
                  ))
                )}
              </div>
              <Button
                type="submit"
                variant="primary"
                disabled={selectedNoteIds.size === 0}
              >
                Add{' '}
                {selectedNoteIds.size > 0 ? selectedNoteIds.size : 'selected'}{' '}
                note{selectedNoteIds.size === 1 ? '' : 's'}
              </Button>
            </form>
          )}

          {sharedNotes.length > 0 && (
            <>
              <Dropdown.Divider />
              <h4 className="h6">Shared in this group</h4>
              <ul className="list-group">
                {sharedNotes.map((note) => (
                  <li
                    className="list-group-item d-flex justify-content-between align-items-center gap-3"
                    key={note.id}
                  >
                    <span>
                      {note.title}
                      <span className="text-muted">
                        {' — '}added by {note.addedByEmail}
                      </span>
                    </span>
                    {(isGroupOwner || note.addedById === currentUserId) && (
                      <form action={handleRemove}>
                        <input type="hidden" name="groupId" value={groupId} />
                        <input type="hidden" name="noteId" value={note.id} />
                        <Button
                          type="submit"
                          variant="outline-danger"
                          size="sm"
                          aria-label={`Remove ${note.title} from group`}
                        >
                          Remove
                        </Button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Dropdown.Menu>
      </Dropdown>

      {message && (
        <div
          className={`alert alert-${error ? 'danger' : 'success'} mt-3 mb-0`}
          role={error ? 'alert' : 'status'}
        >
          {message}
        </div>
      )}
    </div>
  );
};

export default GroupNotesSelector;
