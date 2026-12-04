'use client';

import Link from 'next/link';
import { Button, Card, Col, Form, Row } from 'react-bootstrap';
import { updateNote } from '@/lib/noteActions';

type EditNoteFormProps = {
  note: {
    id: number;
    title: string;
    semester: string;
    subjcode: string;
    crsenumb: string;
    section: string | null;
    instructor: string | null;
    visibility: 'PUBLIC' | 'PRIVATE';
    fileName: string | null;
    textContent: string | null;
  };
};

const EditNoteForm = ({ note }: EditNoteFormProps) => (
  <Card>
    <Card.Body>
      <Form action={updateNote}>
        <input type="hidden" name="id" value={note.id} />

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

        <Row>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="noteSubjcode">
              <Form.Label>Subject Code</Form.Label>
              <Form.Control
                name="subjcode"
                defaultValue={note.subjcode}
                required
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="noteCrsenumb">
              <Form.Label>Course Number</Form.Label>
              <Form.Control
                name="crsenumb"
                defaultValue={note.crsenumb}
                required
              />
            </Form.Group>
          </Col>
        </Row>

        <Row>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="noteSemester">
              <Form.Label>Semester</Form.Label>
              <Form.Control
                name="semester"
                defaultValue={note.semester}
                required
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group className="mb-3" controlId="noteSection">
              <Form.Label>Section</Form.Label>
              <Form.Control
                name="section"
                defaultValue={note.section ?? ''}
              />
            </Form.Group>
          </Col>
        </Row>

        <Form.Group className="mb-3" controlId="noteInstructor">
          <Form.Label>Instructor</Form.Label>
          <Form.Control
            name="instructor"
            defaultValue={note.instructor ?? ''}
          />
        </Form.Group>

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
          />
          <Form.Text className="text-muted">
            Leave empty to keep the current attachment. Maximum file size: 5 MB.
          </Form.Text>
        </Form.Group>

        <div className="d-flex justify-content-end gap-2">
          <Link href="/yournote" className="btn btn-outline-secondary">
            Cancel
          </Link>
          <Button type="submit" variant="primary">
            Save Changes
          </Button>
        </div>
      </Form>
    </Card.Body>
  </Card>
);

export default EditNoteForm;
