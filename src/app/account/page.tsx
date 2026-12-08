"use client";

import { useSession } from 'next-auth/react';
import { Container, Row, Col, Dropdown } from 'react-bootstrap';
import { List } from 'react-bootstrap-icons';
import { useEffect, useState } from 'react';
import RatingCard from '@/components/RatingCard';

interface UserRecord {
	id: number;
	email: string;
	voteCount: number;
}

const Account = () => {
	const { data: session, status } = useSession();
	const [users, setUsers] = useState<UserRecord[]>([]);
	const [loadingUsers, setLoadingUsers] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const fetchUsers = async () => {
 		 	try {
    		const res = await fetch('/api/users');
    		const body = await res.json().catch(() => null);
    	if (!res.ok) {
      	throw new Error(body?.error ?? `Request failed with status ${res.status}`);
    	}
    	setUsers(body as UserRecord[]);
  	} catch (err) {
    	setError(err instanceof Error ? err.message : 'Unknown error');
  	} finally {
    	setLoadingUsers(false);
  	}
	};

		fetchUsers();
	}, []);

	if (status === 'loading') return <p>Loading…</p>;

	const currentUser = session?.user?.email;
	const currentUserRecord = users.find((u) => u.email === currentUser);
  const currentUserVotes = currentUserRecord?.voteCount ?? 0;

	return (
		<main className="py-4" style={{backgroundColor: 'rgb(245, 245, 245)'}}>
			<Container fluid className="mb-5">
				<Row className="p-3 mb-5" style={{backgroundColor: 'rgb(224, 224, 224)'}}>
					<Col>
						<h3>{currentUser}</h3>
					</Col>
					<Col>
						<p>Rating: {loadingUsers ? '…' : currentUserVotes}</p>
						<p>Notes Posted:</p>
					</Col>
					<Col>
					</Col>
				</Row>
				<Row className="px-5">
					<Col>
						<h4>LeaderBoard</h4>
					</Col>
					<Col className="justify-content-end d-flex">
						<Dropdown>
							<Dropdown.Toggle variant="link" className="text-decoration-none" style={{color: 'black'}}>
								<List size={32}/>
							</Dropdown.Toggle>
							<Dropdown.Menu>
								<Dropdown.Item>Top</Dropdown.Item>
								<Dropdown.Item>Your Position</Dropdown.Item>
							</Dropdown.Menu>
						</Dropdown>
					</Col>
				</Row>
				<Row className="px-5">
					<Container className="py-3" style={{border: '2px solid black', borderRadius: '8px'}}>
						{loadingUsers && <p>Loading rankings…</p>}
						{error && <p style={{color: 'red'}}>Error: {error}</p>}
						{!loadingUsers && !error && (
							<>
								{users.map((user, i) => (
  								<RatingCard
    								key={user.id}
    								email={user.email}
    								voteCount={user.voteCount}
										rank={i + 1}
  								/>
								))}
							</>
						)}
					</Container>
				</Row>
			</Container>
		</main>
	);
};

export default Account
