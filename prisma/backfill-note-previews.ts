import { PDFParse } from 'pdf-parse';
import { prisma } from '../src/lib/prisma';

async function backfillMissingPdfPreviews() {
  const notes = await prisma.noteData.findMany({
    where: { fileMimeType: 'application/pdf', previewData: null },
    select: { id: true },
    orderBy: { id: 'asc' },
  });

  console.log(`Found ${notes.length} PDF notes without previews.`);

  for (let index = 0; index < notes.length; index += 1) {
    const { id } = notes[index];
    const note = await prisma.noteData.findUnique({
      where: { id },
      select: { fileData: true },
    });

    if (!note?.fileData) {
      throw new Error(`PDF note ${id} has no attached file.`);
    }

    const parser = new PDFParse({ data: note.fileData });
    try {
      const screenshot = await parser.getScreenshot({
        first: 1,
        desiredWidth: 440,
        imageBuffer: true,
        imageDataUrl: false,
      });
      const previewData = screenshot.pages[0]?.data;

      if (!previewData?.byteLength) {
        throw new Error(`PDF note ${id} did not produce a page-one preview.`);
      }

      const result = await prisma.noteData.updateMany({
        where: { id, previewData: null },
        data: { previewData: Buffer.from(previewData) },
      });

      console.log(
        `[${index + 1}/${notes.length}] ${
          result.count === 1 ? 'Created' : 'Skipped'
        } preview for note ${id}.`,
      );
    } finally {
      await parser.destroy();
    }
  }
}

try {
  await backfillMissingPdfPreviews();
} finally {
  await prisma.$disconnect();
}
