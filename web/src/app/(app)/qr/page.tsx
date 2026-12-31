import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { QR } from '@/components/QR';
import { TiltCard } from '@/components/TiltCard';
import { requireProfile } from '@/lib/dal';
import { SITE_HOST, SITE_URL } from '@/lib/env';
import { activeView, taglineFor, VIEW_LABEL } from '@/lib/profile';
import { CardTools } from './CardTools';
import { CardFace } from '@/components/NightDraw';
import { characterFor, TRIBE_LABEL } from '@/lib/night';

export const metadata: Metadata = { title: 'Mi tarjeta' };

const Contactless = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <path d="M8.5 8.5a5 5 0 010 7" />
    <path d="M12 6a8.5 8.5 0 010 12" />
    <path d="M15.5 3.5a12 12 0 010 17" />
  </svg>
);

export default async function MyCardPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  const name = me.display_name || `@${me.handle}`;
  const tagline = taglineFor(me, view);
  const qrUrl = `${SITE_URL}/q/${me.handle}`;
  return (
    <div className="wrap page passpage">
      <TiltCard className={`pass big ${view}`} label={`Tu tarjeta en modo ${VIEW_LABEL[view]}`}>
        <span className="pass-shine" aria-hidden />
        <header className="pass-top">
          <span className="logo" style={{ fontSize: 20, color: 'inherit' }}>vayro<i /></span>
          <span className="pass-mode"><Icon name={view === 'night' ? 'moon' : 'brief'} />{VIEW_LABEL[view]}</span>
        </header>
        <div className="pass-id">
          <Avatar name={name} photoUrl={me.photo_url} size="md" />
          <div style={{ minWidth: 0 }}>
            <h1 className="pass-name">{name}</h1>
            {tagline && <p className="pass-tl">{tagline}</p>}
          </div>
          <span className="pass-nfc"><Contactless /></span>
        </div>
        <div className="pass-qr">
          <QR value={qrUrl} label="Tu código QR" />
        </div>
        <footer className="pass-foot">
          <span>{SITE_HOST}/@{me.handle}</span>
          <span>Toca o escanea</span>
        </footer>
      </TiltCard>
      {me.paused && <p className="notice warn" style={{ marginTop: 16 }}>Tu Vayro está en pausa: quien escanee esto solo verá un aviso. <Link href="/panel">Reactivar</Link></p>}
      <p className="small mute passnote">Que te la escaneen con la cámara o con Vayro. Abre siempre el modo que tengas activo.</p>
      {(() => {
        const c = characterFor(me.id);
        return (
          <section className="mychar" aria-label="Tu personaje Vayro">
            <CardFace c={c} label="" />
            <div>
              <span className="mychar-k">Tu personaje Vayro</span>
              <h2>{c.glyph} {c.name}</h2>
              <p className="mute small">«{c.vibe}» · Tribu {TRIBE_LABEL[c.tribe]}</p>
              <p className="small" style={{ marginTop: 8 }}>Es tuyo para siempre. Quien abra tu tarjeta en Night descubre el suyo: si sois el mismo personaje, pasa algo especial.</p>
            </div>
          </section>
        );
      })()}
      <CardTools />
    </div>
  );
}
