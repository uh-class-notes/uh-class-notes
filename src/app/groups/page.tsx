"use client";

import { useState } from 'react';
import { Container, Row, Col, Modal, Form, Button } from 'react-bootstrap'
import { Envelope } from 'react-bootstrap-icons';
import GroupCard from '@/components/GroupCard';

const Groups = () => {
	const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showInvites, setShowInvites] = useState(false);

  const handleClose = () => setShowCreateGroup(false);
  const handleShow = () => setShowCreateGroup(true);
  const handleInvitesClose = () => setShowInvites(false);
  const handleInvitesShow = () => setShowInvites(true);

	const handleSubmit = () => {
    // Handle form submission here
    console.log('Group created');
    handleClose();
  };

	return (
    <main className="py-4">
      <Container fluid className="mb-5">
        <Row className=" pt-4" id="blockbackground">
          <Col className="mx-3">
            <h1>GROUPS</h1>
            <p>Share your notes with others</p>
          </Col>
        </Row>
			  <Row className="p-3 mb-5" style={{backgroundColor: 'rgb(224, 224, 224)'}}>
				  <Col className="text-center" style={{ cursor: 'pointer' }}>
					  Group List
				  </Col>
				  <Col className="text-center" style={{ cursor: 'pointer' }} onClick={handleInvitesShow}>
					  Invites <Envelope className="m-1"/>
				  </Col>
				  <Col className="text-center" style={{ cursor: 'pointer' }} onClick={handleShow}>
					  Create Group
				  </Col>
			  </Row>

			  <Row className="px-0 g-0">
				  <Col xs={2}>
				  </Col>
				  <Col xs={10} className="px-4">
					  <GroupCard/>
				  </Col>
			  </Row>
      </Container>

		  <Modal show={showCreateGroup} onHide={handleClose} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>Create Group</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Group Name</Form.Label>
              <Form.Control type="text" placeholder="Enter group name" required />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Description</Form.Label>
              <Form.Control as="textarea" rows={3} placeholder="Enter group description" />
            </Form.Group>
						<Form.Group className="mb-3">
              <Form.Label>Invite</Form.Label>
              <Form.Control as="textarea" placeholder="Search for users" />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Create Group
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
      
      <Modal show={showInvites} onHide={handleInvitesClose} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>Invites</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div 
          style={{border: '1px solid black', borderRadius: '8px', backgroundColor: 'rgb(224, 224, 224)'}}
          className="p-3">
          <p>You have no invites at this time</p>
        </div>
        </Modal.Body>
      </Modal>
  </main>
	)
};

export default Groups
