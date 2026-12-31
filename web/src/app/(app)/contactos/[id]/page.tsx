import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { ProfileView } from '@/components/ProfileView';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import type { ContactRow } from '@/lib/contacts';
import { openChat } from '../../chats/actions';
import { Notes } from './Notes';

export const metadata: Metadata = { title: 'Persona' };

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireProfile(`/contactos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const c = data as ContactRow;
  const first = c.name.split(' ')[0];
  const connected = c.linked_profile_id
    ? await supabase.rpc('vy_connected_with', { p_other: c.linked_profile_id }).then((r) => r.data === true)
    : false;

  return (
    <div className="wrap page" style={{ maxWidth: 620 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Personas</Link>

      <div className="chead">
        <Avatar name={c.name} photoUrl={c.card?.photoUrl ?? null} size="lg" />
        <div><h1>{c.name}</h1></div>
      </div>

      {c.linked_profile_id && (connected ? (
        <div className="cacts">
          <form action={openChat}><input type="hidden" name="other" value={c.linked_profile_id} /><Submit className="btn acc" pendingText="Abriendo…"><Icon name="chat" />Mensaje</Submit></form>
          <Link className="btn sec" href={`/ruleta?con=${c.linked_profile_id}`}><Icon name="cards" />Jugar</Link>
        </div>
      ) : (
        <p className="notice" style={{ marginTop: 16 }}>Cuando {first} acepte tu tarjeta podréis chatear. Ya le ha llegado un aviso.</p>
      ))}

      {c.card ? (
        <section className="ccard">
          <div className="ppwrap savedpp night">
            <ProfileView pub={c.card} />
          </div>
          {c.links?.tap && <Link className="btn ghost sm" href={`/@${c.links.tap}`} style={{ marginTop: 8 }}>Ver su tarjeta actualizada <Icon name="chev" /></Link>}
        </section>
      ) : (
        <p className="mute small" style={{ marginTop: 16 }}>{first} no tiene tarjeta de Vayro.</p>
      )}

      <Notes id={c.id} initial={c.note ?? ''} name={first} />
    </div>
  );
}
