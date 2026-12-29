import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = { title: 'Funda sin activar', robots: { index: false } };

export default async function ActivatePage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const code = ((await searchParams).code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return (
    <main className="ppwrap" style={{ paddingTop: 24 }}>
      <div className="pp" style={{ padding: '36px 24px' }}>
        <Logo />
        <h1 style={{ fontSize: 28, marginTop: 20 }}>Esta funda aún no tiene dueño</h1>
        <p className="mute" style={{ marginTop: 10 }}>¿Es tuya? Entra y escribe el código de activación de la tarjeta que venía en la caja. Sin ese código nadie puede reclamarla.</p>
        <Link className="btn acc wide" style={{ marginTop: 20 }} href={`/ajustes?activar=${code}#fundas`}>Activar mi funda</Link>
        <p className="small mute" style={{ marginTop: 14 }}>¿No es tuya? Puedes cerrar esta página: no se ha compartido nada.</p>
      </div>
    </main>
  );
}
