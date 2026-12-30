import Link from 'next/link';
import { cardFace, contactLinks, relativeDay, type ContactRow } from '@/lib/contacts';
import { Avatar } from './Avatar';
import { Icon, linkIcon } from './Icon';

/** Tarjeta pequeña para las filas deslizables de la agenda. */
export function MiniCard({ c, today }: { c: ContactRow; today: string }) {
  const f = cardFace(c);
  return (
    <Link className={`mcard ${f.mode === 'night' ? 'night' : ''}`} href={`/contactos/${c.id}`} style={{ ['--c' as string]: f.coverColor }}>
      <span className="mc-cover" />
      <Avatar name={f.name} photoUrl={f.photoUrl} size="md" />
      <b className="mc-name">{f.name}</b>
      <span className="mc-tl">{f.tagline || f.meta || ' '}</span>
      <span className="mc-when">
        {f.mode === 'night' && <Icon name="moon" size={13} />}
        {[c.place || c.event, relativeDay(c.met_on, today)].filter(Boolean).join(' · ')}
      </span>
    </Link>
  );
}

/** Tarjeta grande para el modo "deslizar": todo lo que te dio, con acciones directas. */
export function BigCard({ c, today }: { c: ContactRow; today: string }) {
  const f = cardFace(c);
  const links = contactLinks(c);
  const card = c.card;
  return (
    <article className={`bcard ${f.mode === 'night' ? 'night' : ''}`} style={{ ['--c' as string]: f.coverColor }}>
      <div className="bc-cover">
        <span className="tag">{c.category}</span>
      </div>
      <div className="bc-body">
        <Avatar name={f.name} photoUrl={f.photoUrl} size="lg" />
        <h2 className="bc-name">{f.name}</h2>
        {f.tagline && <p className="bc-tl">{f.tagline}</p>}
        {f.meta && <p className="small mute" style={{ marginTop: 4 }}>{f.meta}</p>}
        <p className="bc-ctx">
          {f.mode === 'night' && <Icon name="moon" size={14} />}
          Os conocisteis {relativeDay(c.met_on, today)}{c.place ? ` en ${c.place}` : ''}{c.event ? ` · ${c.event}` : ''}
        </p>
        {c.note && <p className="bc-note">“{c.note}”</p>}
        {card?.about?.text && <p className="small" style={{ marginTop: 12 }}>{card.about.text}</p>}
        {!!card?.about?.interests.length && (
          <div className="chips" style={{ marginTop: 10 }}>{card.about.interests.slice(0, 6).map((t) => <span className="chip static" key={t}>{t}</span>)}</div>
        )}
        <div className="bc-acts">
          {links.slice(0, 4).map((l) => (
            <a key={l.kind} className="bc-act" href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer nofollow" aria-label={`${l.label}: ${l.value}`}>
              <Icon name={linkIcon(l.kind)} />
              <span>{l.label}</span>
            </a>
          ))}
          <a className="bc-act" href={`/contactos/${c.id}/vcard`} aria-label="Guardar en los contactos del móvil">
            <Icon name="dl" />
            <span>Al móvil</span>
          </a>
        </div>
        <Link className="btn sec wide" style={{ marginTop: 14 }} href={`/contactos/${c.id}`}>Ver ficha y notas</Link>
      </div>
    </article>
  );
}
