export async function downloadWithProgress(url, filename, onProgress) {
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    let message = `Download failed (${response.status}).`;
    try {
      const data = await response.json();
      if (data.error) message = data.error;
    } catch {
      // Keep the generic message.
    }
    throw new Error(message);
  }

  const total = Number(response.headers.get('content-length')) || 0;
  const type = response.headers.get('content-type') || 'application/octet-stream';
  let blob;

  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onProgress?.(total > 0 ? Math.min(1, received / total) : null);
    }

    blob = new Blob(chunks, { type });
  } else {
    blob = await response.blob();
    onProgress?.(1);
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename || 'download';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
