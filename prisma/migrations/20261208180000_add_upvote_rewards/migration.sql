ALTER TABLE "User"
ADD COLUMN "upvoteCredits" INTEGER NOT NULL DEFAULT 0;

UPDATE "User" AS u
SET "upvoteCredits" = (
  SELECT COUNT(*)
  FROM "NoteData" AS n
  INNER JOIN "NoteVote" AS nv ON nv."noteId" = n.id
  WHERE n."userId" = u.id
);

CREATE TABLE "VoteCredit" (
  "id" SERIAL NOT NULL,
  "voterId" INTEGER NOT NULL,
  "noteId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "VoteCredit_pkey" PRIMARY KEY ("id")
);

INSERT INTO "VoteCredit" ("voterId", "noteId")
SELECT "userId", "noteId"
FROM "NoteVote";

CREATE UNIQUE INDEX "VoteCredit_voterId_noteId_key"
ON "VoteCredit"("voterId", "noteId");

CREATE INDEX "VoteCredit_noteId_idx"
ON "VoteCredit"("noteId");

ALTER TABLE "VoteCredit"
ADD CONSTRAINT "VoteCredit_voterId_fkey"
FOREIGN KEY ("voterId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VoteCredit"
ADD CONSTRAINT "VoteCredit_noteId_fkey"
FOREIGN KEY ("noteId") REFERENCES "NoteData"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RewardRedemption" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "rewardId" TEXT NOT NULL,
  "rewardName" TEXT NOT NULL,
  "creditCost" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "RewardRedemption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RewardRedemption_userId_rewardId_key"
ON "RewardRedemption"("userId", "rewardId");

CREATE INDEX "RewardRedemption_userId_createdAt_idx"
ON "RewardRedemption"("userId", "createdAt");

ALTER TABLE "RewardRedemption"
ADD CONSTRAINT "RewardRedemption_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
