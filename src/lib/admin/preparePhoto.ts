'use client';

const MAX_SIDE_PX = 1200;
const TARGET_BYTES = 500 * 1024;

/**
 * Shrinks a photo in the browser before upload, so a multi-megabyte phone
 * picture loads quickly in the shop. Always returns a JPEG.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("This file can't be read as a photo. Please use a JPEG, PNG or WebP.");

  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser is unable to prepare the photo.');
  // JPEG has no transparency; product images sit on white in the shop.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= TARGET_BYTES) return blob;
  }
  throw new Error('This photo is too large. Please choose a smaller one.');
}
