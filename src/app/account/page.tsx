'use client';

import { useSession } from 'next-auth/react';
import {
  Alert,
  Button,
  Card,
  Container,
  Row,
  Col,
  Dropdown,
} from 'react-bootstrap';
import { List } from 'react-bootstrap-icons';
import { useEffect, useState, useRef } from 'react';
import RatingCard from '@/components/RatingCard';
import { REWARDS } from '@/lib/rewards';

interface UserRecord {
  id: number;
  email: string;
  voteCount: number;
}

interface RedemptionRecord {
  rewardId: string;
  rewardName: string;
  creditCost: number;
  createdAt: string;
}

const Account = () => {
  const { data: session, status } = useSession();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [credits, setCredits] = useState(0);
  const [totalUpvotes, setTotalUpvotes] = useState(0);
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);
  const [loadingRewards, setLoadingRewards] = useState(true);
  const [redeemingReward, setRedeemingReward] = useState<string | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);

  const leaderboardScrollRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await fetch('/api/users');
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            body?.error ?? `Request failed with status ${res.status}`,
          );
        }
        setUsers(body as UserRecord[]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsers();

    const fetchRewards = async () => {
      try {
        const res = await fetch('/api/rewards');
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            body?.error ?? `Request failed with status ${res.status}`,
          );
        }
        setCredits(body.credits);
        setTotalUpvotes(body.totalUpvotes);
        setRedemptions(body.redemptions);
      } catch (err) {
        setRewardError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoadingRewards(false);
      }
    };

    fetchRewards();
  }, []);

  if (status === 'loading') return <p>Loading…</p>;

  const currentUser = session?.user?.email;
  const currentUserRecord = users.find((u) => u.email === currentUser);
  const currentRank =
    currentUserRecord !== undefined
      ? users.findIndex((u) => u.id === currentUserRecord.id) + 1
      : null;
  
  const redeemedRewardIds = new Set(
    redemptions.map((redemption) => redemption.rewardId),
  );

  const redeemReward = async (rewardId: string) => {
    setRedeemingReward(rewardId);
    setRewardError(null);
    setRewardMessage(null);

    try {
      const res = await fetch('/api/rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rewardId }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          body?.error ?? `Request failed with status ${res.status}`,
        );
      }

      setCredits(body.credits);
      setRedemptions((current) => [body.redemption, ...current]);
      setRewardMessage(`${body.redemption.rewardName} redeemed.`);
    } catch (err) {
      setRewardError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setRedeemingReward(null);
    }
  };

  // Scroll the leaderboard panel back to the top ("Top").
  const scrollLeaderboardToTop = () => {
    leaderboardScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Scroll the leaderboard panel so the current user's row is centered.
  const scrollToCurrentUser = () => {
    if (!currentUserRecord) return;
    const container = leaderboardScrollRef.current;
    const row = rowRefs.current.get(currentUserRecord.id);
    if (!container || !row) return;

    const containerTop = container.getBoundingClientRect().top;
    const rowTop = row.getBoundingClientRect().top;
    const offset =
      rowTop - containerTop + container.scrollTop - container.clientHeight / 2;

    container.scrollTo({ top: offset, behavior: 'smooth' });
  };

  return (
    <main className="py-4" style={{ backgroundColor: 'rgb(245, 245, 245)' }}>
      <Container fluid className="mb-5 px-3 px-md-4" style={{ maxWidth: '1100px' }}>
        <Card className="mb-4 border-0 shadow-sm">
          <Card.Body>
            <Row className="align-items-center g-3">
              <Col xs={12} md>
                <h3 className="mb-0">{currentUser}</h3>
              </Col>
              <Col xs={6} md="auto">
                <div className="text-muted">Total upvotes received</div>
                <strong className="fs-4" aria-live="polite">
                  {loadingRewards ? '…' : totalUpvotes}
                </strong>
              </Col>
              <Col xs={6} md="auto">
                <div className="text-muted">Upvote currency</div>
                <strong className="fs-4" aria-live="polite">
                  {loadingRewards ? '…' : credits}
                </strong>
              </Col>
            </Row>
          </Card.Body>
        </Card>

        <section aria-labelledby="leaderboard-heading" className="mx-auto mb-5" style={{ maxWidth: '760px' }}>
          <Row className="align-items-center mb-2">
            <Col>
              <h4 id="leaderboard-heading" className="mb-0">Leaderboard</h4>
            </Col>
            <Col xs="auto">
              <Dropdown>
                <Dropdown.Toggle variant="link" className="text-decoration-none text-dark">
                  <List size={28} />
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <Dropdown.Item onClick={scrollLeaderboardToTop}>
                    Top
                  </Dropdown.Item>
                  <Dropdown.Item
                    onClick={scrollToCurrentUser}
                    disabled={!currentUserRecord}
                  >
                    Your Position
                    {currentRank !== null && (
                      <span className="text-muted ms-1">(#{currentRank})</span>
                    )}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </Col>
          </Row>
          <Card>
            <Card.Body className="p-3" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {loadingUsers && <p className="mb-0">Loading rankings…</p>}
              {error && <Alert variant="danger" className="mb-0">Error: {error}</Alert>}
              {!loadingUsers && !error && users.slice(0, 5).map((user, i) => (
                <RatingCard
                  key={user.id}
                  email={user.email}
                  voteCount={user.voteCount}
                  rank={i + 1}
                />
              ))}
            </Card.Body>
          </Card>
        </section>

        <section aria-labelledby="rewards-heading" className="mb-5">
          <h4 id="rewards-heading">Redeem your upvotes</h4>
          <p className="text-muted">
            Earn one credit whenever a note you posted receives an upvote.
          </p>
          {rewardError && <Alert variant="danger">{rewardError}</Alert>}
          {rewardMessage && <Alert variant="success">{rewardMessage}</Alert>}
          <Row className="g-3">
            {REWARDS.map((reward) => {
              const isRedeemed = redeemedRewardIds.has(reward.id);
              return (
                <Col key={reward.id} xs={12} md={4}>
                  <Card className="h-100">
                    <Card.Body className="d-flex flex-column">
                      <Card.Title>{reward.name}</Card.Title>
                      <Card.Text className="text-muted">{reward.description}</Card.Text>
                      <div className="mt-auto">
                        <p className="mb-2"><strong>{reward.creditCost} credits</strong></p>
                        <Button
                          variant={isRedeemed ? 'outline-success' : 'primary'}
                          disabled={
                            isRedeemed ||
                            loadingRewards ||
                            redeemingReward !== null ||
                            credits < reward.creditCost
                          }
                          onClick={() => redeemReward(reward.id)}
                        >
                          {isRedeemed
                            ? 'Redeemed'
                            : redeemingReward === reward.id
                              ? 'Redeeming…'
                              : credits < reward.creditCost
                                ? 'Locked'
                                : 'Redeem'}
                        </Button>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              );
            })}
          </Row>
          {!loadingRewards && redemptions.length > 0 && (
            <p className="mt-3 mb-0">
              <strong>Your badges:</strong>{' '}
              {redemptions.map((redemption) => redemption.rewardName).join(' · ')}
            </p>
          )}
        </section>
      </Container>
    </main>
  );
};

export default Account;
