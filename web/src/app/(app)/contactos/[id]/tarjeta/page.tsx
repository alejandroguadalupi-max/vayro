import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { ProfileView } from '@/components/ProfileView';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import type { ContactRow } from '@/lib/contacts';

export const metadata: Metadata = { title: 'Su tarjeta' };

/** Su tarjeta tal como la guardaste (para quien ya no tiene enlace a su Vayro). */
export default async function SavedCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireProfile(`/contactos/${id}/tarjeta`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('id,name,card').eq('id', id).maybeSingle();
  const c = data as Pick<ContactRow, 'id' | 'name' | 'card'> | null;
  if (!c?.card) notFound();
  return (
    <div className="wrap page" style={{ maxWidth: 520 }}>
      <Link className="btn ghost sm" href={`/contactos/${c.id}`} style={{ paddingLeft: 0 }}><Icon name="back" />{c.name.split(' ')[0]}</Link>
      <div className="ppwrap savedpp night" style={{ marginTop: 10, minHeight: 0, background: 'none' }}>
        <ProfileView pub={c.card} />
      </div>
    </div>
  );
}
