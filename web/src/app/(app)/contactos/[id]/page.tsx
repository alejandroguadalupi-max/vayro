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
import { Roulette } from '@/components/Roulette';
import { pairSeed } from '@/lib/night';
import { ContactForm } from './ContactForm';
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
  const interest = c.linked_profile_id ? await interestWith(supabase, c.linked_profile_id) : null;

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

      {(asView(c.mode) === 'night' || c.card?.view === 'night') && (
        <div style={{ marginTop: 16 }}>
          <Roulette seed={pairSeed(me.display_name || me.handle, c.name)} title={nuevo ? '¡Os habéis guardado! Ruleta para los dos' : 'Ruleta para los dos'} />
        </div>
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
        <a className="lnk" href={`/contactos/${c.id}/vcard`}>
          <span className="ic"><Icon name="dl" /></span>
          <span className="t"><b>Guardar en los contactos del móvil</b><span>Con su teléfono y redes</span></span>
          <Icon name="chev" />
        </a>
        {c.links?.tap && (
          <Link className="lnk" href={`/@${c.links.tap}`}>
            <span className="ic"><span className="logo" style={{ fontSize: 11 }}>v<i /></span></span>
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
