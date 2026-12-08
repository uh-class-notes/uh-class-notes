"use client";

import { Card, Col, Row } from 'react-bootstrap';

interface RatingCardProps {
	email: string;
	voteCount?: number;
	rank?: number;
}

const RatingCard = ({ email, voteCount = 0, rank }: RatingCardProps) => {
	return (
		<Card className="mb-2">
			<Card.Body>
				<Card.Text className="py-2">
					<Row>
						<Col>
							{rank !== undefined && <strong className="me-2">{rank}.</strong>}
							{email}
						</Col>
						<Col className="text-end">
							Votes: {voteCount}
						</Col>
					</Row>
				</Card.Text>
			</Card.Body>
		</Card>
	);
};

export default RatingCard;
