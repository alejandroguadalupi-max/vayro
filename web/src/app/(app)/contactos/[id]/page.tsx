import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Icon, linkIcon } from '@/components/Icon';
import { ProfileView } from '@/components/ProfileView';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { contactLinks, SOURCE_LABEL, type ContactRow } from '@/lib/contacts';
import { asView, VIEW_LABEL } from '@/lib/profile';
import { Submit } from '@/components/Submit';
import { inviteToPlay } from '../../afterdark/actions';
import { openChat } from '../../chats/actions';
import { MemoryForm } from '../../recuerdos/MemoryForm';
import { ContactForm } from './ContactForm';
import { LogoMark } from '@/components/Logo';
import { InterestButton } from '@/components/InterestButton';
import { interestWith } from '@/lib/interest';

export const metadata: Metadata = { title: 'Contacto' };

const links = contactLinks;

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const me = await requireProfile(`/contactos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const c = data as ContactRow;
  const [interest, connected] = c.linked_profile_id
    ? await Promise.all([interestWith(supabase, c.linked_profile_id), supabase.rpc('vy_connected_with', { p_other: c.linked_profile_id }).then((r) => r.data === true)])
    : [null, false];

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Contactos</Link>
      {nuevo && <p className="notice" style={{ marginTop: 12 }}>Guardado. Añade dónde os conocisteis y una nota mientras lo recuerdas.</p>}
      <div className="row" style={{ marginTop: 16 }}>
        <Avatar name={c.name} size="md" />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 32 }}>{c.name}</h1>
          <p className="mute small">
            {[c.role, c.company].filter(Boolean).join(' · ')}
            {(c.role || c.company) && ' · '}
            <span className="tag">{SOURCE_LABEL[c.source]}</span>
          </p>
        </div>
      </div>

      {interest && (
        <div style={{ marginTop: 16 }}>
          <InterestButton contactId={c.id} name={c.name} initial={interest} />
        </div>
      )}
      {!c.linked_profile_id && asView(c.mode) === 'night' && (
        <p className="small mute" style={{ marginTop: 14 }}>
          {c.name.split(' ')[0]} no tiene Vayro: el «me gustaría volver a verte» privado solo funciona entre cuentas. Pásale tu enlace para que se haga la suya.
        </p>
      )}

      {c.linked_profile_id && (
        <section className="tonight">
          <p className="sec-t" style={{ marginTop: 0 }}>Esta noche con {c.name.split(' ')[0]}</p>
          {connected ? (
            <>
              <div className="tonight-acts">
                <form action={inviteToPlay}><input type="hidden" name="other" value={c.linked_profile_id} /><Submit className="btn tonight-ad" pendingText="Invitando…"><Icon name="cards" />Jugar AFTER DARK</Submit></form>
                <form action={openChat}><input type="hidden" name="other" value={c.linked_profile_id} /><Submit className="btn sec" pendingText="…"><Icon name="chat" />Chat de la noche</Submit></form>
              </div>
              <details className="tonight-mem">
                <summary>Guardar un recuerdo juntos</summary>
                <MemoryForm partnerId={c.linked_profile_id} partnerName={c.name.split(' ')[0]} />
              </details>
            </>
          ) : (
            <p className="small mute">Cuando {c.name.split(' ')[0]} acepte tu tarjeta y estéis los dos en la agenda del otro, podréis jugar a AFTER DARK, chatear esta noche y guardar recuerdos.</p>
          )}
        </section>
      )}

      {c.card && (
        <details className="savedcard" open>
          <summary>
            <span>La tarjeta que te dio</span>
            <span className="small mute">modo {VIEW_LABEL[c.card.view] ?? 'Social'} · {new Date(c.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: me.timezone })}</span>
          </summary>
          <div className={`ppwrap savedpp ${c.card.view === 'night' ? 'night' : ''}`}>
            <ProfileView pub={c.card} />
          </div>
        </details>
      )}

      <div style={{ marginTop: 16 }}>
        {c.links?.tap && (
          <Link className="lnk" href={`/@${c.links.tap}`}>
            <span className="ic"><LogoMark size={6} /></span>
            <span className="t"><b>Su tarjeta Vayro en vivo</b><span>Siempre actualizada · @{c.links.tap}</span></span>
            <Icon name="chev" />
          </Link>
        )}
        {links(c).map((l) => (
          <a key={l.kind} className="lnk" href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer nofollow">
            <span className="ic"><Icon name={linkIcon(l.kind)} /></span>
            <span className="t"><b>{l.label}</b><span>{l.value}</span></span>
            <Icon name="chev" />
          </a>
        ))}
        {!c.links?.tap && links(c).length === 0 && <p className="small mute">Sin redes guardadas.</p>}
      </div>

      <ContactForm
        id={c.id}
        categories={me.categories.includes(c.category) ? me.categories : [...me.categories, c.category]}
        initial={{
          name: c.name, category: c.category, status: c.status, met_on: c.met_on, place: c.place, event: c.event, tags: c.tags,
          note: c.note, reminder_on: c.reminder_on ?? '', reminder_text: c.reminder_text, reminder_done: c.reminder_done,
        }}
        timezone={me.timezone}
      />
    </div>
  );
}
