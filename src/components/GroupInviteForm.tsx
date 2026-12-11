'use client';

import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { inviteToGroup } from '@/lib/groupActions';

type GroupInviteFormProps = {
  groupId: number;
};

const GroupInviteForm = ({ groupId }: GroupInviteFormProps) => {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function handleInvite(formData: FormData) {
    setMessage(null);
    const result = await inviteToGroup(formData);
    setError(!result.success);
    setMessage(result.message);
  }

  return (
    <form action={handleInvite}>
      <input type="hidden" name="groupId" value={groupId} />
      {message && (
        <div
          className={`alert alert-${error ? 'danger' : 'success'}`}
          role={error ? 'alert' : 'status'}
        >
          {message}
        </div>
      )}
      <div className="mb-3">
        <label className="form-label" htmlFor={`invite-${groupId}`}>
          Email
        </label>
        <input
          id={`invite-${groupId}`}
          className="form-control"
          name="email"
          type="email"
          placeholder="person@example.com"
          required
        />
      </div>
      <Button type="submit" variant="primary">
        Invite
      </Button>
    </form>
  );
};

export default GroupInviteForm;
