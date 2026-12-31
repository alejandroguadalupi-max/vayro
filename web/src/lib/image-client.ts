/** Reduce una foto en el móvil antes de subirla (máx. 1600 px, JPEG): sube rápido y pesa poco. */
export async function shrinkImage(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('not_image');
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
  return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
}
