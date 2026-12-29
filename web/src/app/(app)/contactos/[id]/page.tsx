import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Icon, linkIcon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { SOURCE_LABEL, type ContactRow } from '@/lib/contacts';
import { ContactForm } from './ContactForm';

export const metadata: Metadata = { title: 'Contacto' };

function links(c: ContactRow) {
  const L = c.links ?? {};
  const out: { kind: string; label: string; value: string; href: string }[] = [];
  if (L.instagram) out.push({ kind: 'instagram', label: 'Instagram', value: `@${L.instagram}`, href: `https://instagram.com/${L.instagram}` });
  if (L.whatsapp) out.push({ kind: 'whatsapp', label: 'WhatsApp', value: L.whatsapp, href: `https://wa.me/${L.whatsapp.replace(/\D/g, '')}` });
  if (L.email) out.push({ kind: 'email', label: 'Email', value: L.email, href: `mailto:${L.email}` });
  if (L.linkedin) out.push({ kind: 'linkedin', label: 'LinkedIn', value: `in/${L.linkedin}`, href: `https://www.linkedin.com/in/${L.linkedin}` });
  if (L.web) out.push({ kind: 'web', label: 'Web', value: L.web, href: `https://${L.web.replace(/^https?:\/\//, '')}` });
  return out;
}

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const me = await requireProfile(`/contactos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const c = data as ContactRow;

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

      <div style={{ marginTop: 16 }}>
        {c.links?.tap && (
          <Link className="lnk" href={`/@${c.links.tap}`}>
            <span className="ic"><span className="logo" style={{ fontSize: 12 }}>TAP</span></span>
            <span className="t"><b>Perfil TAP</b><span>Siempre actualizado · @{c.links.tap}</span></span>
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
