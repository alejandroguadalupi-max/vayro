import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

const MAX = 4 * 1024 * 1024;
export type Bucket = 'memories' | 'chat' | 'statuses' | 'grupo';

/** Comprueba por los primeros bytes que es de verdad una imagen (no basta con el tipo que dice el navegador). */
function sniff(b: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

/** Sube una foto a un bucket privado. Devuelve la ruta, o un error legible. */
export async function uploadPhoto(bucket: Bucket, folder: string, file: unknown): Promise<{ path?: string; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return {};
  if (file.size > MAX) return { error: 'La foto pesa demasiado (máximo 4 MB).' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return { error: 'Ese archivo no es una foto válida.' };
  const path = `${folder}/${crypto.randomUUID()}.${type.split('/')[1].replace('jpeg', 'jpg')}`;
  const { error } = await createAdminClient().storage.from(bucket).upload(path, bytes, { contentType: type, upsert: false });
  if (error) return { error: 'No se pudo subir la foto.' };
  return { path };
}

/** URLs temporales (1 h) para fotos que el usuario ya tiene permiso para ver. */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const { data } = await createAdminClient().storage.from(bucket).createSignedUrls(paths, 3600);
  for (const d of data ?? []) if (d.path && d.signedUrl) out.set(d.path, d.signedUrl);
  return out;
}

export async function removePhotos(bucket: Bucket, paths: string[]) {
  if (paths.length) await createAdminClient().storage.from(bucket).remove(paths).catch(() => undefined);
}
