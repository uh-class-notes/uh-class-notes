-- CreateTable
CREATE TABLE "NoteBookmark" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "noteId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteBookmark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NoteBookmark_noteId_idx" ON "NoteBookmark"("noteId");

-- CreateIndex
CREATE INDEX "NoteBookmark_userId_idx" ON "NoteBookmark"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "NoteBookmark_userId_noteId_key" ON "NoteBookmark"("userId", "noteId");

-- AddForeignKey
ALTER TABLE "NoteBookmark" ADD CONSTRAINT "NoteBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteBookmark" ADD CONSTRAINT "NoteBookmark_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "NoteData"("id") ON DELETE CASCADE ON UPDATE CASCADE;
