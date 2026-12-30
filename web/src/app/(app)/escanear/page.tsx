import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { SITE_HOST } from '@/lib/env';
import { Scanner } from './Scanner';

export const metadata: Metadata = { title: 'Escanear QR' };

export default async function ScanPage() {
  await requireProfile('/escanear');
  return (
    <div className="wrap page" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: 34 }}>Escanear QR</h1>
      <p className="mute" style={{ marginTop: 8 }}>
        Para cuando la otra persona no tiene funda o tu móvil no lee NFC. Apunta a su QR y se abre su tarjeta, lista para guardarla en tu agenda.
      </p>
      <Scanner hosts={[SITE_HOST]} />
      <div className="card flat" style={{ marginTop: 18 }}>
        <h3>¿Dónde está su QR?</h3>
        <ul className="small" style={{ margin: '10px 0 0', paddingLeft: 18, display: 'grid', gap: 6 }}>
          <li><b>Si tiene Vayro:</b> que abra Vayro y pulse <b>Mi tarjeta</b> (arriba a la derecha). También vale el QR impreso en la caja de su funda.</li>
          <li><b>Si no tiene Vayro:</b> muchos móviles enseñan un QR de contacto. Lo leemos y rellenamos su nombre y teléfono por ti.</li>
          <li><b>¿Lo prefieres al revés?</b> Enséñale <Link href="/qr">tu QR</Link>: lo puede leer con la cámara normal, sin instalar nada.</li>
        </ul>
      </div>
      <p className="small mute" style={{ marginTop: 14, textAlign: 'center' }}>
        ¿Sin QR a mano? <Link href="/contactos/nuevo">Añádelo a mano</Link> <Icon name="chev" size={12} />
      </p>
    </div>
  );
}
