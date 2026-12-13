CREATE TYPE "NoteVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

ALTER TABLE "NoteData"
  ADD COLUMN "visibility" "NoteVisibility" NOT NULL DEFAULT 'PUBLIC';
