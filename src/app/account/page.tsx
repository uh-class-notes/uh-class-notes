"use client";

import { useSession } from 'next-auth/react';
import { Container, Row, Col } from 'react-bootstrap';
import { useEffect, useState } from 'react';
import RatingCard from '@/components/RatingCard';

interface UserRecord {
	id: number;
	email: string;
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
	return (
	<main className="py-4" style={{backgroundColor: 'rgb(245, 245, 245)'}}>
		<Container fluid className="mb-5">
			<Row className="p-3 mb-5" style={{backgroundColor: 'rgb(224, 224, 224)'}}>
				<Col>
					<h3>{currentUser}</h3>
				</Col>
				<Col>
					Rating:
					<br/>
					Notes Posted:
				</Col>
				<Col>
				</Col>
			</Row>
			<Row className="px-5">
				<h4>LeaderBoard</h4>
				<Container className="py-3" style={{border: '2px solid black', borderRadius: '8px'}}>
					{loadingUsers && <p>Loading rankings…</p>}
					{error && <p style={{color: 'red'}}>Error: {error}</p>}
					{!loadingUsers && !error && (
						<>
							{users.map((user) => (
								<RatingCard key={user.id} email={user.email} />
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
