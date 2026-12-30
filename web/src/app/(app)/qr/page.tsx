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

export const metadata: Metadata = { title: 'Mi tarjeta' };

export default async function MyCardPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  const name = me.display_name || `@${me.handle}`;
  const tagline = taglineFor(me, view);
  const qrUrl = `${SITE_URL}/q/${me.handle}`;
  return (
    <div className="wrap page" style={{ maxWidth: 440 }}>
      <TiltCard className={`pass ${view}`} label={`Tu tarjeta en modo ${VIEW_LABEL[view]}`}>
        <header className="pass-top">
          <span className="logo" style={{ fontSize: 18, color: 'inherit' }}>vayro<i /></span>
          <span className="pass-mode"><Icon name={view === 'night' ? 'moon' : 'brief'} />{VIEW_LABEL[view]}</span>
        </header>
        <div className="pass-id">
          <Avatar name={name} photoUrl={me.photo_url} size="md" />
          <div>
            <h1 className="pass-name">{name}</h1>
            {tagline && <p className="pass-tl">{tagline}</p>}
          </div>
        </div>
        <div className="pass-qr">
          <QR value={qrUrl} label="Tu código QR" />
          <p>{SITE_HOST}/@{me.handle}</p>
        </div>
      </TiltCard>
      {me.paused && <p className="notice warn" style={{ marginTop: 14 }}>Tu Vayro está en pausa: quien escanee esto solo verá un aviso. <Link href="/panel">Reactivar</Link></p>}
      <p className="small mute" style={{ marginTop: 14, textAlign: 'center' }}>
        Enséñalo para que te escaneen si su móvil no lee NFC. Abre siempre el modo que tengas activo, igual que tu funda.
      </p>
      <CardTools name={name} handle={me.handle} tagline={tagline} photoUrl={me.photo_url} qrUrl={qrUrl} view={view} />
    </div>
  );
}
