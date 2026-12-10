'use client';

import { useSession } from 'next-auth/react'; // v5 compatible
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { Container, Nav, Navbar, NavDropdown } from 'react-bootstrap';
import {
  BoxArrowRight,
  Lock,
  PersonFill,
  PersonPlusFill,
} from 'react-bootstrap-icons';

const NavBar: React.FC = () => {
  const { data: session, status } = useSession();
  const pathName = usePathname();
  if (status === 'loading') return null;
  const currentUser = session?.user?.email;
  return (
    <Navbar bg="dark" expand="lg">
      <Container>
        <Navbar.Brand href="/" className="d-flex align-items-center gap-2 ps-1">
          <Image
            src="/Hawaii_Warriors_logo.webp"
            alt="Hawaii Warriors"
            width={48}
            height={48}
            className="flex-shrink-0 d-none d-sm-block"
            style={{
              width: '48px',
              height: '48px',
              marginRight: '2px',
              transform: 'translateX(-8px)',
              objectFit: 'contain',
            }}
          />
          <span>UH Class Notes</span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            {session && (
              <>
                <Nav.Link id="view-notes-nav" href="/notes" active={pathName === '/notes'}>
                  Notes
                </Nav.Link>
                <Nav.Link id="your-notes-nav" href="/yournote" active={pathName === '/yournote'}>
                  Your Notes
                </Nav.Link>
                <Nav.Link id="groups-nav" href="/groups" active={pathName === '/groups'}>
                  Groups
                </Nav.Link>
                <Nav.Link id="create-notes-nav" href="/create" active={pathName === '/create'}>
                  Create
                </Nav.Link>
                {session.user.role === 'ADMIN' && (
                  <Nav.Link id="admin-nav" href="/admin" active={pathName === '/admin'}>
                    Admin
                  </Nav.Link>
                )}
              </>
            )}
          </Nav>
          <Nav>
            {session ? (
              <NavDropdown id="login-dropdown" title={currentUser}>
                <NavDropdown.Item
                  href="/account">
                  Account
                </NavDropdown.Item>
                <NavDropdown.Item
                  id="login-dropdown-sign-out"
                  href="/auth/signout"
                >
                  <BoxArrowRight />
                  Sign Out
                </NavDropdown.Item>
                <NavDropdown.Item
                  id="login-dropdown-change-password"
                  href="/auth/change-password"
                >
                  <Lock />
                  Change Password
                </NavDropdown.Item>
              </NavDropdown>
            ) : (
              <NavDropdown id="login-dropdown" title="Login">
                <NavDropdown.Item
                  id="login-dropdown-sign-in"
                  href="/auth/signin"
                >
                  <PersonFill />
                  Sign in
                </NavDropdown.Item>
                <NavDropdown.Item
                  id="login-dropdown-sign-up"
                  href="/auth/signup"
                >
                  <PersonPlusFill />
                  Sign up
                </NavDropdown.Item>
              </NavDropdown>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default NavBar;
