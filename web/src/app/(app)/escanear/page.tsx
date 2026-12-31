import type { Metadata } from 'next';
import Link from 'next/link';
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
          <li><b>Si tiene Vayro:</b> que abra Vayro y pulse <b>Tarjeta</b>, el botón central de abajo.</li>
          <li><b>Si no tiene Vayro:</b> enséñale tu QR; puede abrir tu tarjeta sin instalar nada y enviarte la suya.</li>
          <li><b>¿Lo prefieres al revés?</b> Enséñale <Link href="/qr">tu QR</Link>: lo puede leer con la cámara normal, sin instalar nada.</li>
        </ul>
      </div>

    </div>
  );
}
