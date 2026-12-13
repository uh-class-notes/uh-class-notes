CREATE TABLE "NoteReport" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "noteId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "NoteReport_noteId_idx" ON "NoteReport"("noteId");
CREATE INDEX "NoteReport_userId_idx" ON "NoteReport"("userId");
CREATE UNIQUE INDEX "NoteReport_userId_noteId_key" ON "NoteReport"("userId", "noteId");

ALTER TABLE "NoteReport"
ADD CONSTRAINT "NoteReport_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "NoteReport"
ADD CONSTRAINT "NoteReport_noteId_fkey"
FOREIGN KEY ("noteId") REFERENCES "NoteData"("id") ON DELETE CASCADE ON UPDATE CASCADE;
