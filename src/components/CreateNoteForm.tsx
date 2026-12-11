'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { Button, Card, Col, Form, Row } from 'react-bootstrap';
import { PlusSquareFill } from 'react-bootstrap-icons';
import ClassOfferingFields, {
  type ClassOption,
} from '@/components/ClassOfferingFields';
import { createNote } from '@/lib/noteActions';

type CreateNoteFormProps = {
  classOptions: ClassOption[];
};

const CreateNoteForm = ({ classOptions }: CreateNoteFormProps) => {
  const [visibility, setVisibility] = useState('PUBLIC');

  const [thumbnail, setThumbnail] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');
  const [fileError, setFileError] = useState('');

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    setThumbnail('');
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl('');
    }
    setFileError('');

    if (!file) {
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError('The file must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }

    if (file.type === 'application/pdf') {
      setPdfPreviewUrl(URL.createObjectURL(file));
      return;
    }

    if (!file.type.startsWith('image/')) {
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setThumbnail(reader.result as string);
    };

    reader.onerror = () => {
      setFileError('Unable to preview the image.');
    };

    reader.readAsDataURL(file);
  };

  return (
    <Card>
      <Card.Body>
        <form action={createNote}>
          <Row>
            <Col md={8}>
              <Form.Group className="mb-3" controlId="noteTitle">
                <Form.Label>Title</Form.Label>
                <Form.Control
                  name="title"
                  type="text"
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
                  value={visibility}
                  onChange={(event) => setVisibility(event.target.value)}
                  required
                >
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <ClassOfferingFields classOptions={classOptions} />

          <Form.Group
            className="mb-3"
            controlId="noteFile"
          >
            <Form.Label>Upload File</Form.Label>
            <Form.Control
              name="file"
              type="file"
              accept=".avif,.bmp,.gif,.jpeg,.jpg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv"
              onChange={handleFileChange}
            />
            <Form.Text className="text-muted">
              Maximum file size: 5 MB. Image files will show a preview.
            </Form.Text>
            {fileError && (
              <div className="text-danger mt-2">{fileError}</div>
            )}
            {thumbnail && (
              <div className="mt-3">
                <Form.Label>Image Preview</Form.Label>
                <div
                  className="border border-dark rounded overflow-hidden"
                  style={{
                    width: '280px',
                    maxWidth: '100%',
                    height: '220px',
                  }}
                >
                  <Card.Img
                    src={thumbnail}
                    alt="Note image preview"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'top',
                    }}
                  />
                </div>
              </div>
            )}
            {pdfPreviewUrl && (
              <div className="mt-3">
                <Form.Label>PDF Preview</Form.Label>
                <div
                  className="border border-dark rounded overflow-hidden"
                  style={{
                    width: '280px',
                    maxWidth: '100%',
                    height: '220px',
                  }}
                >
                  <iframe
                    src={pdfPreviewUrl}
                    title="PDF preview"
                    className="border-0"
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
              </div>
            )}
          </Form.Group>

          <Form.Group
            className="mb-3"
            controlId="noteText"
          >
            <Form.Label>Note Text</Form.Label>
            <Form.Control
              name="textContent"
              as="textarea"
              rows={8}
            />
          </Form.Group>

          <div className="d-flex gap-2 justify-content-end">
            <Button type="submit" variant="green">
              <PlusSquareFill className="me-2" />
              Submit
            </Button>

            <a
              className="btn btn-outline-secondary"
              href="/yournote"
            >
              Cancel
            </a>
          </div>
        </form>
      </Card.Body>
    </Card>
  );
};

export default CreateNoteForm;
