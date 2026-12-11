CREATE TABLE "StudyGroupNote" (
    "groupId" INTEGER NOT NULL,
    "noteId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyGroupNote_pkey" PRIMARY KEY ("groupId", "noteId")
);

CREATE INDEX "StudyGroupNote_noteId_idx" ON "StudyGroupNote"("noteId");
CREATE INDEX "StudyGroupNote_addedById_idx" ON "StudyGroupNote"("addedById");

ALTER TABLE "StudyGroupNote"
ADD CONSTRAINT "StudyGroupNote_groupId_fkey"
FOREIGN KEY ("groupId") REFERENCES "StudyGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "StudyGroupNote_noteId_fkey"
FOREIGN KEY ("noteId") REFERENCES "NoteData"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "StudyGroupNote_addedById_fkey"
FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
