export async function createPdfThumbnail(file: File) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();

  const pdf = await pdfjs.getDocument({
    data: await file.arrayBuffer(),
  }).promise;

  try {
    const page = await pdf.getPage(1);
    const initialViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(
      1,
      440 / initialViewport.width,
      620 / initialViewport.height,
    );
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas is unavailable.');
    }

    await page.render({ canvas, canvasContext: context, viewport }).promise;
    const thumbnail = canvas.toDataURL('image/jpeg', 0.72);
    canvas.width = 0;
    canvas.height = 0;
    return thumbnail;
  } finally {
    await pdf.destroy();
  }
}
