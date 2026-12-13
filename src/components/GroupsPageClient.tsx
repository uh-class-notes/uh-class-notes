'use client';

import { useState } from 'react';
import { Button, Col, Container, Form, Modal, Row } from 'react-bootstrap';
import { Envelope, Plus } from 'react-bootstrap-icons';
import GroupCard from '@/components/GroupCard';
import {
  createGroup,
  respondToInvite,
} from '@/lib/groupActions';

type GroupSummary = {
  id: number;
  name: string;
  description: string | null;
  _count: { members: number };
};

type InviteSummary = {
  id: number;
  group: {
    id: number;
    name: string;
    description: string | null;
  };
};

type GroupsPageClientProps = {
  groups: GroupSummary[];
  invites: InviteSummary[];
};

const GroupsPageClient = ({ groups, invites }: GroupsPageClientProps) => {
  const [showCreate, setShowCreate] = useState(false);
  const [showInvites, setShowInvites] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(formData: FormData) {
    setError(null);
    const result = await createGroup(formData);
    if (!result.success) {
      setError(result.message);
      return;
    }
    window.location.href = '/groups';
  }

  async function handleInviteResponse(formData: FormData) {
    setError(null);
    const result = await respondToInvite(formData);
    if (!result.success) setError(result.message);
  }

  return (
    <main className="py-4">
      <Container fluid className="mb-5">
        <Row className="pt-4" id="blockbackground">
          <Col className="mx-3">
            <h1>GROUPS</h1>
            <p>Share your notes with others</p>
          </Col>
        </Row>
        <Row className="p-3 mb-4" style={{ backgroundColor: 'rgb(224, 224, 224)' }}>
          <Col className="text-center">
            <Button
              type="button"
              variant="link"
              className="text-dark text-decoration-none"
              onClick={() => setShowInvites(true)}
            >
              Invites <Envelope className="m-1" />
              {invites.length > 0 && (
                <span className="badge bg-primary ms-1">{invites.length}</span>
              )}
            </Button>
          </Col>
          <Col className="text-center">
            <Button
              type="button"
              variant="link"
              className="text-dark text-decoration-none"
              onClick={() => setShowCreate(true)}
            >
              Create Group
            </Button>
          </Col>
        </Row>

        {error && <div className="alert alert-danger">{error}</div>}

        {groups.length === 0 ? (
          <div className="text-center py-5">
            <h4>You are not in any groups yet.</h4>
            <Button variant="primary" onClick={() => setShowCreate(true)}>
              <Plus className="me-1" />
              Create a Group
            </Button>
          </div>
        ) : (
          <Row xs={1} md={2} lg={3} className="g-4">
            {groups.map((group) => (
              <Col key={group.id}>
                <GroupCard
                  id={group.id}
                  name={group.name}
                  description={group.description}
                  memberCount={group._count.members}
                />
              </Col>
            ))}
          </Row>
        )}
      </Container>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>Create Group</Modal.Title>
        </Modal.Header>
        <form action={handleCreate}>
          <Modal.Body>
            {error && <div className="alert alert-danger">{error}</div>}
            <div className="mb-3">
              <label className="form-label" htmlFor="groupName">
                Group Name
              </label>
              <input
                id="groupName"
                className="form-control"
                name="name"
                type="text"
                placeholder="Enter group name"
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="groupDescription">
                Description
              </label>
              <textarea
                id="groupDescription"
                className="form-control"
                name="description"
                rows={3}
                placeholder="Enter group description"
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="groupInvites">
                Invite emails
              </label>
              <textarea
                id="groupInvites"
                className="form-control"
                name="invites"
                rows={2}
                placeholder="person@example.com, another@example.com"
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Create Group
            </Button>
          </Modal.Footer>
        </form>
      </Modal>

      <Modal show={showInvites} onHide={() => setShowInvites(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Invites</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {invites.length === 0 ? (
            <p className="mb-0">You have no invites at this time.</p>
          ) : (
            invites.map((invite) => (
              <div
                key={invite.id}
                className="border rounded p-3 mb-2"
                style={{ backgroundColor: 'rgb(224, 224, 224)' }}
              >
                <h6>{invite.group.name}</h6>
                <p className="mb-3">{invite.group.description || 'No description'}</p>
                <div className="d-flex gap-2">
                  <Form action={handleInviteResponse}>
                    <input type="hidden" name="inviteId" value={invite.id} />
                    <input type="hidden" name="action" value="accept" />
                    <Button type="submit" variant="success" size="sm">
                      Accept
                    </Button>
                  </Form>
                  <Form action={handleInviteResponse}>
                    <input type="hidden" name="inviteId" value={invite.id} />
                    <input type="hidden" name="action" value="decline" />
                    <Button type="submit" variant="outline-secondary" size="sm">
                      Decline
                    </Button>
                  </Form>
                </div>
              </div>
            ))
          )}
        </Modal.Body>
      </Modal>
    </main>
  );
};

export default GroupsPageClient;
