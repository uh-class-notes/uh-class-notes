type NoteImageData = {
  imageUrl?: string | null;
  fileData?: Uint8Array | null;
  fileMimeType?: string | null;
};

export function getNoteImage(
  note?: NoteImageData | null
): string | undefined {
  if (!note) {
    return undefined;
  }

  if (
    note.fileData &&
    note.fileMimeType?.startsWith('image/')
  ) {
    const base64 = Buffer.from(note.fileData).toString('base64');

    return `data:${note.fileMimeType};base64,${base64}`;
  }

  return note.imageUrl || undefined;
}
