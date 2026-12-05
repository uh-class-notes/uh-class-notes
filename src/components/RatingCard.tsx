"use client";

import { Card } from 'react-bootstrap';

interface UserEmailCardProps {
	email: string;
}

const RatingCard = ({ email }: UserEmailCardProps) => {
	return (
		<Card className="mb-2">
			<Card.Body>
				<Card.Text className="py-2">{email}</Card.Text>
			</Card.Body>
		</Card>
	);
};

export default RatingCard;
