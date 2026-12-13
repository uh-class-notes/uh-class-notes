'use client';

import { useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { Button, Card, Col, Form, Row } from 'react-bootstrap';
import ClassOfferingFields, {
  type ClassOption,
} from '@/components/ClassOfferingFields';
import { createPdfThumbnail } from '@/lib/pdfPreview';
import { updateNote } from '@/lib/noteActions';

type EditNoteFormProps = {
  classOptions: ClassOption[];
  note: {
    id: number;
    title: string;
    semester: string;
    subjcode: string;
    crsenumb: string;
    section: string | null;
    noteDate: string | null;
    instructor: string | null;
    visibility: 'PUBLIC' | 'PRIVATE';
    fileName: string | null;
    textContent: string | null;
  };
};

const EditNoteForm = ({ classOptions, note }: EditNoteFormProps) => {
  const [pdfThumbnail, setPdfThumbnail] = useState('');
  const [isGeneratingPdfThumbnail, setIsGeneratingPdfThumbnail] =
    useState(false);
  const [fileError, setFileError] = useState('');

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setPdfThumbnail('');
    setFileError('');

    if (
      !file ||
      (file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf'))
    ) {
      setIsGeneratingPdfThumbnail(false);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError('The file must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }

    setIsGeneratingPdfThumbnail(true);
    try {
      setPdfThumbnail(await createPdfThumbnail(file));
    } catch {
      setFileError(
        'Unable to generate a PDF preview. The PDF can still be uploaded.',
      );
    } finally {
      setIsGeneratingPdfThumbnail(false);
    }
  };

  return (
    <Card>
      <Card.Body>
        <Form action={updateNote}>
          <input type="hidden" name="pdfPreview" value={pdfThumbnail} />
          <input type="hidden" name="id" value={note.id} />

          <Row>
            <Col md={8}>
              <Form.Group className="mb-3" controlId="noteTitle">
                <Form.Label>Title</Form.Label>
                <Form.Control
                  name="title"
                  type="text"
                  defaultValue={note.title}
                  maxLength={120}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-3" controlId="noteVisibility">
                <Form.Label>Visibility</Form.Label>
                <Form.Select
                  name="visibility"
                  defaultValue={note.visibility}
                  required
                >
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <ClassOfferingFields
            classOptions={classOptions}
            initial={{
              semester: note.semester,
              subjcode: note.subjcode,
              crsenumb: note.crsenumb,
              section: note.section,
              noteDate: note.noteDate,
            }}
          />

          <Form.Group className="mb-3" controlId="noteText">
            <Form.Label>Note Text</Form.Label>
            <Form.Control
              name="textContent"
              as="textarea"
              rows={8}
              defaultValue={note.textContent ?? ''}
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="noteFile">
            <Form.Label>Replace Attachment</Form.Label>
            {note.fileName && (
              <p className="mb-2">Current attachment: {note.fileName}</p>
            )}
            <Form.Control
              name="file"
              type="file"
              accept=".avif,.bmp,.gif,.jpeg,.jpg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv"
              onChange={handleFileChange}
            />
            <Form.Text className="text-muted">
              Leave empty to keep the current attachment. Maximum file size: 5
              MB. Replacing a PDF generates a first-page preview.
            </Form.Text>
            {fileError && <div className="text-danger mt-2">{fileError}</div>}
            {isGeneratingPdfThumbnail && (
              <div className="small text-muted mt-2" role="status">
                Generating PDF preview…
              </div>
            )}
            {pdfThumbnail && (
              <div className="mt-3">
                <Form.Label>First-page PDF Preview</Form.Label>
                <div
                  className="border border-dark rounded overflow-hidden"
                  style={{
                    width: '280px',
                    maxWidth: '100%',
                    height: '220px',
                  }}
                >
                  <Card.Img
                    src={pdfThumbnail}
                    alt="First page PDF preview"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                    }}
                  />
                </div>
              </div>
            )}
          </Form.Group>

          <div className="d-flex justify-content-end gap-2">
            <Link href="/yournote" className="btn btn-outline-secondary">
              Cancel
            </Link>
            <Button
              type="submit"
              variant="green"
              disabled={isGeneratingPdfThumbnail}
            >
              Save Changes
            </Button>
          </div>
        </Form>
      </Card.Body>
    </Card>
  );
};

export default EditNoteForm;
