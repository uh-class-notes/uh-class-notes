CREATE TABLE "NoteVote" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "noteId" INTEGER NOT NULL,

    CONSTRAINT "NoteVote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NoteVote_userId_noteId_key" ON "NoteVote"("userId", "noteId");
CREATE INDEX "NoteVote_noteId_idx" ON "NoteVote"("noteId");

ALTER TABLE "NoteVote" ADD CONSTRAINT "NoteVote_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NoteVote" ADD CONSTRAINT "NoteVote_noteId_fkey"
    FOREIGN KEY ("noteId") REFERENCES "NoteData"("id") ON DELETE CASCADE ON UPDATE CASCADE;
