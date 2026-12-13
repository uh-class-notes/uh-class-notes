'use client';

import Link from 'next/link';
import { Card } from 'react-bootstrap';

type GroupCardProps = {
  id: number;
  name: string;
  description: string | null;
  memberCount: number;
};

const GroupCard = ({ id, name, description, memberCount }: GroupCardProps) => (
  <Card className="h-100 border-dark border-2 position-relative">
    <Card.Body>
      <Card.Title>
        <Link
          href={`/groups/${id}`}
          className="stretched-link text-dark text-decoration-none"
        >
          {name}
        </Link>
      </Card.Title>
      <Card.Text className="mb-2">
        {description || 'No description'}
      </Card.Text>
      <small className="text-muted">
        {memberCount} {memberCount === 1 ? 'member' : 'members'}
      </small>
    </Card.Body>
  </Card>
);

export default GroupCard;