-- Generalize note image storage so it can also hold document uploads.
ALTER TABLE "NoteData" RENAME COLUMN "imageData" TO "fileData";
ALTER TABLE "NoteData" ADD COLUMN "fileName" TEXT;
ALTER TABLE "NoteData" ADD COLUMN "fileMimeType" TEXT;

ALTER TABLE "NoteData" DROP CONSTRAINT "NoteData_content_check";
ALTER TABLE "NoteData"
  ADD CONSTRAINT "NoteData_content_check"
  CHECK ("fileData" IS NOT NULL OR "imageUrl" IS NOT NULL OR "textContent" IS NOT NULL);
