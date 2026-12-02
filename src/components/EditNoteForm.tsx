'use client';

import { Button, Form, Row, Col } from 'react-bootstrap';
import Link from 'next/link';
import { updateNote } from '@/lib/noteActions';

type EditNoteFormProps = {
  note: {
    id: number;
    title: string;
    semester: string;
    subjcode: string;
    crsenumb: string | number;
    section: string | number | null;
    instructor: string | null;
    textContent: string | null;
  };
};

const EditNoteForm = ({ note }: EditNoteFormProps) => (
  <Form action={updateNote}>

    <input type="hidden" name="id" value={note.id} />

    <Form.Group className="mb-3">
      <Form.Label>Title</Form.Label>
      <Form.Control
        name="title"
        defaultValue={note.title}
        maxLength={120}
        required
      />
    </Form.Group>

    <Row>
      <Col>
        <Form.Group className="mb-3">
          <Form.Label>Subject</Form.Label>
          <Form.Control
            name="subjcode"
            defaultValue={note.subjcode}
            required
          />
        </Form.Group>
      </Col>

      <Col>
        <Form.Group className="mb-3">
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
      <Col>
        <Form.Group className="mb-3">
          <Form.Label>Semester</Form.Label>
          <Form.Control
            name="semester"
            defaultValue={note.semester}
            required
          />
        </Form.Group>
      </Col>

      <Col>
        <Form.Group className="mb-3">
          <Form.Label>Section</Form.Label>
          <Form.Control
            name="section"
            defaultValue={note.section ?? ''}
          />
        </Form.Group>
      </Col>
    </Row>

    <Form.Group className="mb-3">
      <Form.Label>Instructor</Form.Label>
      <Form.Control
        name="instructor"
        defaultValue={note.instructor ?? ''}
      />
    </Form.Group>

    <Form.Group className="mb-3">
      <Form.Label>Note Content</Form.Label>
      <Form.Control
        as="textarea"
        name="textContent"
        rows={8}
        defaultValue={note.textContent ?? ''}
      />
    </Form.Group>

	<Form.Group className="mb-3">
	<Form.Label>Change Image</Form.Label>
	<Form.Control
		type="file"
		name="image"
		accept="image/*, .pdf"
	/>
	<Form.Text className="text-muted">
		Leave empty to keep the existing image.
		Maximum file size: 5 MB.
	</Form.Text>
	</Form.Group>

    <Button type="submit" variant="primary">
      Save Changes
    </Button>

    <Link
      href="/yournote"
      className="btn btn-secondary ms-2"
    >
      Cancel
    </Link>

  </Form>
);

export default EditNoteForm;
