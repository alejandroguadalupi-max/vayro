import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { QR } from '@/components/QR';
import { requireProfile } from '@/lib/dal';
import { SITE_HOST, SITE_URL } from '@/lib/env';
import { activeView, VIEW_LABEL } from '@/lib/profile';
import { CardTools } from './CardTools';

export const metadata: Metadata = { title: 'Mi tarjeta' };


export default async function MyCardPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  const name = me.display_name || `@${me.handle}`;
  const qrUrl = `${SITE_URL}/q/${me.handle}`;
  return (
    <div className="wrap page" style={{ maxWidth: 440 }}>
      <article className={`pass ${view}`} aria-label={`Tu tarjeta en modo ${VIEW_LABEL[view]}`}>
        <header className="pass-top">
          <span className="logo" style={{ fontSize: 18, color: 'inherit' }}>vayro<i /></span>
          <span className="pass-mode"><span className={`dot ${view}`} />{VIEW_LABEL[view]}</span>
        </header>
        <div className="pass-id">
          <Avatar name={name} photoUrl={me.photo_url} size="md" />
          <div>
            <h1 className="pass-name">{view === 'night' ? name.split(' ')[0] : name}</h1>
            {me.tagline && <p className="pass-tl">{me.tagline}</p>}
          </div>
        </div>
        <div className="pass-qr">
          <QR value={qrUrl} label="Tu cÃ³digo QR" />
          <p>{SITE_HOST}/@{me.handle}</p>
        </div>
      </article>
      {me.paused && <p className="notice warn" style={{ marginTop: 14 }}>Tu Vayro estÃ¡ en pausa: quien escanee esto solo verÃ¡ un aviso. <Link href="/panel">Reactivar</Link></p>}
      <p className="small mute" style={{ marginTop: 12, textAlign: 'center' }}>
        El QR abre siempre el modo que tengas activo en ese momento, igual que tu funda.
      </p>
      <CardTools name={name} handle={me.handle} tagline={me.tagline} photoUrl={me.photo_url} qrUrl={qrUrl} />
    </div>
  );
}
