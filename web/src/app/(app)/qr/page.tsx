import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { QR } from '@/components/QR';
import { requireProfile } from '@/lib/dal';
import { SITE_URL } from '@/lib/env';
import { activeView, VIEW_LABEL } from '@/lib/profile';

export const metadata: Metadata = { title: 'Mi QR' };

export default async function MyQrPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  return (
    <div className="wrap page" style={{ maxWidth: 460, textAlign: 'center' }}>
      <div className={`myqr ${view}`}>
        <Avatar name={me.display_name || me.handle} photoUrl={me.photo_url} size="md" />
        <h1 style={{ fontSize: 28, marginTop: 10 }}>{me.display_name || `@${me.handle}`}</h1>
        <p className="small" style={{ opacity: 0.8, marginTop: 4 }}>Modo {VIEW_LABEL[view]}</p>
        <div className="qrbig">
          <QR value={`${SITE_URL}/q/${me.handle}`} label="Tu código QR" />
        </div>
        <p style={{ marginTop: 14 }}>Que lo escanee con la cámara del móvil o con Vayro.</p>
      </div>
      {me.paused && <p className="notice warn" style={{ marginTop: 14 }}>Tu Vayro está en pausa: quien escanee esto solo verá un aviso. <Link href="/panel">Reactivar</Link></p>}
      <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
        <Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear el suyo</Link>
        <a className="btn sec" href={`/@${me.handle}/vcard`}><Icon name="card" />Mi vCard</a>
      </div>
      <p className="small mute" style={{ marginTop: 14 }}>Abre la misma tarjeta que tu funda, y en el mismo modo. Sube el brillo si cuesta leerlo.</p>
    </div>
  );
}
