'use server';

import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { removePhotos, signedUrls, uploadPhoto } from '@/lib/uploads';

export type ChatMsg = { id: string; mine: boolean; body: string; photo: string | null; at: string };
export type ChatSnapshot = { messages: ChatMsg[]; opened_at: string | null; expires_at: string | null; closed: boolean };

/** Abrir (o crear) el chat con una conexión. */
export async function openChat(fd: FormData) {
  await requireProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('chat_with', { p_other: String(fd.get('other') ?? '') });
  if (error || !data) redirect(`/chats?error=${encodeURIComponent('Solo puedes chatear con alguien con quien hayas intercambiado tarjetas.')}`);
  redirect(`/chats/${data}`);
}

/** Mensajes del chat (con URLs temporales para las fotos). */
export async function chatSnapshot(chatId: string): Promise<ChatSnapshot | null> {
  const me = await requireProfile();
  const supabase = await createClient();
  const { data: c } = await supabase.from('chats').select('id, opened_at, expires_at').eq('id', chatId).maybeSingle();
  if (!c) return null;
  const closed = !!c.expires_at && new Date(c.expires_at as string).getTime() <= Date.now();
  const { data } = await supabase.from('chat_messages').select('id, sender_id, body, photo_path, created_at').eq('chat_id', chatId).order('created_at').limit(500);
  const rows = data ?? [];
  const urls = await signedUrls('chat', rows.map((r) => r.photo_path as string | null).filter((p): p is string => !!p));
  return {
    opened_at: c.opened_at as string | null,
    expires_at: c.expires_at as string | null,
    closed,
    messages: rows.map((r) => ({ id: r.id as string, mine: r.sender_id === me.id, body: r.body as string, photo: r.photo_path ? urls.get(r.photo_path as string) ?? null : null, at: r.created_at as string })),
  };
}

const ERR: Record<string, string> = { closed: 'La noche ha terminado: este chat ya está cerrado.', rate_limited: 'Vas muy rápido. Espera unos segundos.', not_connected: 'Ya no estáis conectados.' };

export async function sendMessage(fd: FormData): Promise<{ error?: string; snapshot?: ChatSnapshot | null }> {
  await requireProfile();
  const chatId = String(fd.get('chat') ?? '');
  const body = String(fd.get('body') ?? '').trim().slice(0, 1000);
  const supabase = await createClient();
  const { data: c } = await supabase.from('chats').select('id').eq('id', chatId).maybeSingle();
  if (!c) return { error: 'Chat no encontrado.' };
  const up = await uploadPhoto('chat', chatId, fd.get('photo'));
  if (up.error) return { error: up.error };
  if (!body && !up.path) return {};
  const { error } = await supabase.rpc('chat_send', { p_chat: chatId, p_body: body, p_photo: up.path ?? null });
  if (error) {
    if (up.path) await removePhotos('chat', [up.path]);
    return { error: Object.entries(ERR).find(([k]) => error.message.includes(k))?.[1] ?? 'No se pudo enviar.' };
  }
  return { snapshot: await chatSnapshot(chatId) };
}
