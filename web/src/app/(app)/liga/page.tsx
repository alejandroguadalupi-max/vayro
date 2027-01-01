import { redirect } from 'next/navigation';

/** La antigua «liga» ahora es «Tu grupo»: los enlaces viejos siguen funcionando. */
export default async function OldLeague({ searchParams }: { searchParams: Promise<{ codigo?: string; unirse?: string }> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.unirse) q.set('unirse', sp.unirse);
  if (sp.codigo) q.set('g', sp.codigo);
  redirect(`/grupo${q.size ? `?${q}` : ''}`);
}
