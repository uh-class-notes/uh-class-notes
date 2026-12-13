export function getNoteImage(
  fileData: Uint8Array | null,
  fileMimeType: string | null,
  imageUrl: string | null,
): string | null {
  if (fileData && fileData.length > 0) {
    if (fileMimeType && !fileMimeType.startsWith('image/')) {
      return imageUrl || null;
    }

    const buffer = Buffer.from(fileData);

    let mimeType = 'image/jpeg';

    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      mimeType = 'image/png';
    } else if (
      buffer.toString('ascii', 0, 3) === 'GIF'
    ) {
      mimeType = 'image/gif';
    } else if (
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
      mimeType = 'image/webp';
    }

    return `data:${fileMimeType || mimeType};base64,${buffer.toString('base64')}`;
  }

  return imageUrl || null;
}