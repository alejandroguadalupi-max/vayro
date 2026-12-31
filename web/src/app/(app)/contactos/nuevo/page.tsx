import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { activeView } from '@/lib/profile';
import { NewContactForm } from './NewContactForm';

export const metadata: Metadata = { title: 'Añadir contacto' };

type SP = { name?: string; phone?: string; email?: string; link?: string; desde?: string };

export default async function NewContactPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireProfile('/contactos/nuevo');
  const sp = await searchParams;
  const pick = (v: string | undefined, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
  const initial = { name: pick(sp.name, 80), phone: pick(sp.phone, 24).replace(/[^\d+\s]/g, ''), email: pick(sp.email, 120), link: pick(sp.link, 300) };
  return (
    <div className="wrap page" style={{ maxWidth: 560 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Contactos</Link>
      <h1 style={{ fontSize: 34, marginTop: 12 }}>Añadir contacto</h1>
      <p className="mute" style={{ marginTop: 8 }}>
        {sp.desde === 'qr' ? 'Hemos leído su QR. Revisa los datos y guarda dónde os conocisteis.' : 'Para gente sin Vayro. Si tiene QR, es más rápido escanearlo.'}
      </p>
      {sp.desde !== 'qr' && <Link className="btn sec wide" style={{ marginTop: 16 }} href="/escanear"><Icon name="scan" />Escanear su QR</Link>}
      <NewContactForm initial={initial} night={activeView(me) === 'night'} />
    </div>
  );
}
