import type { ReactNode } from 'react';
import type { PublicLink, PublicProfile } from '@/lib/profile';
import { asStyle, themeOf } from '@/lib/cardstyle';
import { Avatar } from './Avatar';
import { IceCard } from './IceCard';
import { Icon, linkIcon } from './Icon';

function LinkRow({ l, preview }: { l: PublicLink; preview?: boolean }) {
  const inner = (
    <>
      <span className="ic"><Icon name={linkIcon(l.kind)} /></span>
      <span className="t"><b>{l.label}</b><span>{l.value}</span></span>
      <Icon name="chev" />
    </>
  );
  if (preview) return <span className="lnk">{inner}</span>;
  const external = l.href.startsWith('http');
  return (
    <a className="lnk" href={l.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
      {inner}
    </a>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="blk">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

const Chips = ({ items, style }: { items: string[]; style?: React.CSSProperties }) =>
  items.length ? (
    <div className="chips" style={{ marginTop: 12, ...style }}>
      {items.map((t) => <span className="chip static" key={t}>{t}</span>)}
    </div>
  ) : null;

/**
 * Perfil público. Recibe ya filtrado (PublicProfile): no puede mostrar nada oculto.
 * `actions` es la zona de botones (guardar, enviar el mío), distinta en cada contexto.
 */
export function ProfileView({ pub, actions, preview, below }: { pub: PublicProfile; actions?: ReactNode; preview?: boolean; below?: ReactNode }) {
  const theme = pub.view;
  const st = asStyle(pub.style);
  const t = themeOf(st.theme);
  const night = theme === 'night';
  const vars = night
    ? { ['--ca' as string]: t.a, ['--cb' as string]: t.b, ['--vbg' as string]: t.bg }
    : { ['--c' as string]: pub.coverColor };
  return (
    <article
      className={`pp ${theme} ${night ? 'vc' : ''}`}
      style={vars}
      {...(night ? { 'data-theme': st.theme, 'data-pattern': st.pattern, 'data-font': st.font } : {})}
    >
      <div className="cover">
        {night && <span className="vc-aura" aria-hidden />}
        {night && <span className="vc-pat" aria-hidden />}
        {night && st.sticker && <span className="vc-sticker" aria-hidden>{st.sticker}</span>}
        {night && <span className="vc-mark" aria-hidden>VAYRO</span>}
      </div>
      <div className="pin">
        <span className="vc-ring"><Avatar name={pub.name || pub.handle} photoUrl={pub.photoUrl} size="lg" /></span>
        <div className="nm">
          {pub.name || 'Tu nombre'}
          {pub.verified && (
            <span title="Identidad verificada" style={{ color: 'var(--acc)', display: 'inline-block', verticalAlign: 'middle', marginLeft: 6 }}>
              <Icon name="badge" />
            </span>
          )}
        </div>
        {pub.tagline && <p className="tl">{pub.tagline}</p>}
        {pub.meta && <p className="meta">{pub.meta}</p>}
        {actions}


        {pub.social.length > 0 && <Block title="Redes">{pub.social.map((l) => <LinkRow key={l.kind} l={l} preview={preview} />)}</Block>}
        {pub.about && (
          <Block title="Sobre mí">
            {pub.about.text && <p>{pub.about.text}</p>}
            <Chips items={pub.about.interests} />
          </Block>
        )}
        {pub.icebreakers.length > 0 && <Block title="Para empezar a hablar"><IceCard phrases={pub.icebreakers} /></Block>}
        {pub.seeking && <Block title="Por aquí para"><span className="chip static">{pub.seeking}</span></Block>}
        {pub.pro && (
          <Block title="Profesional">
            <p>
              <b>{pub.pro.role}</b>
              {pub.pro.company && `${pub.pro.role ? ' en ' : ''}${pub.pro.company}`}
            </p>
            {pub.pro.what && <p className="mute" style={{ marginTop: 6 }}>{pub.pro.what}</p>}
            <Chips items={pub.pro.services} />
            {pub.pro.links.map((l) => <LinkRow key={l.kind + l.value} l={l} preview={preview} />)}
          </Block>
        )}
        {pub.projects.length > 0 && (
          <Block title="Proyectos">
            {pub.projects.map((p, i) => (
              <div className="proj" key={i}>
                <b>{p.title}</b>
                {p.description && <p className="mute small" style={{ marginTop: 2 }}>{p.description}</p>}
                {p.url && (preview ? <p className="small" style={{ marginTop: 6 }}>{p.url}</p> : (
                  <a className="small" style={{ display: 'inline-block', marginTop: 6 }} href={`https://${p.url}`} target="_blank" rel="noopener noreferrer nofollow">{p.url}</a>
                ))}
              </div>
            ))}
          </Block>
        )}
        {pub.opps && (
          <Block title="Oportunidades">
            {pub.opps.offers.length > 0 && (<><p className="small mute">Ofrezco</p><Chips items={pub.opps.offers} style={{ margin: '6px 0 14px' }} /></>)}
            {pub.opps.seeks.length > 0 && (<><p className="small mute">Busco</p><Chips items={pub.opps.seeks} style={{ marginTop: 6 }} /></>)}
          </Block>
        )}
        {pub.contact.length > 0 && <Block title="Contacto">{pub.contact.map((l) => <LinkRow key={l.kind} l={l} preview={preview} />)}</Block>}
        {below}
      </div>
    </article>
  );
}
