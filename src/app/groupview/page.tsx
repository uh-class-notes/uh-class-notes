"use client";

import { useState } from 'react';
import {Container, Row, Col, Modal, Form, Button } from 'react-bootstrap';
import { PersonPlus } from 'react-bootstrap-icons';

const GroupView = () => {
  const [showInvites, setShowInvites] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  
  const handleInviteClose = () => setShowInvites(false);
  const handleInviteShow = () => setShowInvites(true);
  const handlePeopleClose = () => setShowPeople(false);
  const handlePeopleShow = () => setShowPeople(true);
  
  const handleSubmit = () => {
    // Handle form submission here
    console.log('Group created');
    handleInviteClose();
  };

  return (
  <main className="py-4">
    <Container fluid>
      <Row className="pt-4" id="blockbackground">
        <Col className="mx-3">
          <h1>TITLE</h1>
          <p>Description</p>
        </Col>
      </Row>
      <Row className="p-3 mb-5" style={{backgroundColor: 'rgb(224, 224, 224)'}}>
        <Col className="text-center" style={{ cursor: 'pointer' }} onClick={handleInviteShow}>
           Invite<PersonPlus className="m-1"/>
        </Col>
        <Col className="text-center" style={{ cursor: 'pointer' }} onClick={handlePeopleShow}>
          View Group Members
        </Col>
        <hr className="mt-2"/>
        <p className="form-label">Search for a class</p>
          <input
            type="text"
            placeholder="Class name..."
            className="form-control mb-4"
          />
      </Row>

      <Row className="px-0 g-0">

        {/* Left sidebar */}
        <Col xs={2}>
          <h4 className="pt-2">Sort By:</h4>

          <select className="form-control mb-4">
            <option>Fall 2026</option>
            <option>Spring 2026</option>
            <option>Fall 2025</option>
          </select>

          <input
            type="text"
            placeholder="Search by professor..."
            className="form-control mb-4"
          />

          <input
            type="checkbox"
            className="form-check-input mb-4"
          />
          <label className="form-check-label">
            Bookmarked
          </label>
        </Col>
        <Col xs={10}>
        </Col>
      </Row>
    </Container>

    <Modal show={showInvites} onHide={handleInviteClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Invite People</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Invite</Form.Label>
            <Form.Control as="textarea" placeholder="Search for users" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleInviteClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit">
            Invite
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>

    <Modal show={showPeople} onHide={handlePeopleClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Group Members</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div 
          style={{border: '1px solid black', borderRadius: '8px', backgroundColor: 'rgb(224, 224, 224)'}}
          className="p-3">
          <p>Group member 1</p>
        </div>
      </Modal.Body>
    </Modal>

  </main>
  )
};

export default GroupView