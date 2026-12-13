CREATE TABLE "SavedNoteClass" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "semester" TEXT NOT NULL,
    "subjcode" TEXT NOT NULL,
    "crsenumb" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "showInNotes" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SavedNoteClass_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedNoteClass_userId_courseSection_key"
ON "SavedNoteClass"("userId", "year", "semester", "subjcode", "crsenumb", "section");

ALTER TABLE "SavedNoteClass"
ADD CONSTRAINT "SavedNoteClass_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
