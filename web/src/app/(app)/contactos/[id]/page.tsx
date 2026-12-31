import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Icon, linkIcon } from '@/components/Icon';
import { ProfileView } from '@/components/ProfileView';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { contactLinks, relativeDay, localDate, type ContactRow } from '@/lib/contacts';
import { asView } from '@/lib/profile';
import { Submit } from '@/components/Submit';
import { inviteToPlay } from '../../afterdark/actions';
import { openChat } from '../../chats/actions';
import { ContactForm } from './ContactForm';
import { InterestButton } from '@/components/InterestButton';
import { interestWith } from '@/lib/interest';

export const metadata: Metadata = { title: 'Contacto' };

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const me = await requireProfile(`/contactos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const c = data as ContactRow;
  const night = asView(c.mode) === 'night';
  const first = c.name.split(' ')[0];
  const [interest, connected] = c.linked_profile_id
    ? await Promise.all([
        night ? interestWith(supabase, c.linked_profile_id) : Promise.resolve(null),
        supabase.rpc('vy_connected_with', { p_other: c.linked_profile_id }).then((r) => r.data === true),
      ])
    : [null, false];
  const links = contactLinks(c);
  const sub = night ? [c.place, relativeDay(c.met_on, localDate(me.timezone))] : [[c.role, c.company].filter(Boolean).join(' en '), c.event || c.place];

  return (
    <div className="wrap page" style={{ maxWidth: 720 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />{night ? 'Personas' : 'Contactos'}</Link>
      {nuevo && <p className="notice" style={{ marginTop: 12 }}>Guardado.{connected ? ' Estáis conectados: ya podéis chatear y jugar.' : ''}</p>}

      <div className="chead">
        <Avatar name={c.name} photoUrl={c.card?.photoUrl ?? null} size="lg" />
        <div>
          <h1>{c.name}</h1>
          {sub.filter(Boolean).length > 0 && <p className="mute">{sub.filter(Boolean).join(' · ')}</p>}
        </div>
      </div>

      {night && c.linked_profile_id && (
        connected ? (
          <div className="cacts">
            <form action={openChat}><input type="hidden" name="other" value={c.linked_profile_id} /><Submit className="btn acc" pendingText="Abriendo…"><Icon name="chat" />Mensaje</Submit></form>
            <form action={inviteToPlay}><input type="hidden" name="other" value={c.linked_profile_id} /><Submit className="btn sec" pendingText="Invitando…"><Icon name="cards" />Jugar After Dark</Submit></form>
          </div>
        ) : (
          <p className="notice" style={{ marginTop: 16 }}>Cuando {first} acepte tu tarjeta quedaréis conectados y podréis chatear y jugar a AFTER DARK. Le ha llegado un aviso.</p>
        )
      )}

      {interest && (
        <div style={{ marginTop: 12 }}>
          <InterestButton contactId={c.id} name={c.name} initial={interest} />
        </div>
      )}

      {(c.links?.tap || links.length > 0) && (
        <div style={{ marginTop: 18 }}>
          {links.map((l) => (
            <a key={l.kind} className="lnk" href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer nofollow">
              <span className="ic"><Icon name={linkIcon(l.kind)} /></span>
              <span className="t"><b>{l.label}</b><span>{l.value}</span></span>
              <Icon name="chev" />
            </a>
          ))}
        </div>
      )}

      {c.card && (
        <details className="savedcard">
          <summary><span>Su tarjeta</span><span className="small mute">la que te dio al conoceros</span></summary>
          <div className={`ppwrap savedpp ${c.card.view === 'night' ? 'night' : ''}`}>
            <ProfileView pub={c.card} />
          </div>
          {c.links?.tap && <Link className="btn ghost sm" href={`/@${c.links.tap}`} style={{ marginTop: 8 }}>Ver su tarjeta actualizada <Icon name="chev" /></Link>}
        </details>
      )}

      <ContactForm
        id={c.id}
        night={night}
        initial={{
          name: c.name, met_on: c.met_on, place: c.place, event: c.event,
          note: c.note, reminder_on: c.reminder_on ?? '', reminder_text: c.reminder_text, reminder_done: c.reminder_done,
        }}
        timezone={me.timezone}
      />
    </div>
  );
}
