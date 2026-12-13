import { prisma } from '@/lib/prisma';
import { getNoteImage } from '@/lib/noteImage';

type NoteCardImageSource = {
  id: number;
  fileMimeType: string | null;
  imageUrl: string | null;
};

export async function getNoteCardImages(
  notes: readonly NoteCardImageSource[],
): Promise<Map<number, string | null>> {
  const imageNoteIds = notes
    .filter(
      ({ fileMimeType }) =>
        fileMimeType === null ||
        fileMimeType.toLowerCase().startsWith('image/'),
    )
    .map(({ id }) => id);
  const [fileBackedImages, pdfPreviews] = await Promise.all([
    imageNoteIds.length > 0
      ? prisma.noteData.findMany({
          where: { id: { in: imageNoteIds } },
          select: { id: true, fileData: true, fileMimeType: true },
        })
      : Promise.resolve([]),
    notes.some(({ fileMimeType }) => fileMimeType === 'application/pdf')
      ? prisma.noteData.findMany({
          where: {
            id: {
              in: notes
                .filter(
                  ({ fileMimeType }) => fileMimeType === 'application/pdf',
                )
                .map(({ id }) => id),
            },
            previewData: { not: null },
          },
          select: { id: true },
        })
      : Promise.resolve([]),
  ]);
  const imagesById = new Map(
    fileBackedImages.map((note) => [
      note.id,
      getNoteImage(note.fileData, note.fileMimeType, null),
    ]),
  );
  const pdfPreviewIds = new Set(pdfPreviews.map(({ id }) => id));

  return new Map(
    notes.map((note) => [
      note.id,
      imagesById.get(note.id) ??
        (note.fileMimeType === 'application/pdf' && pdfPreviewIds.has(note.id)
          ? `/api/notes/${note.id}/preview`
          : note.imageUrl),
    ]),
  );
}
