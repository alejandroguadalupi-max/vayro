import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = { title: 'TAP desactivado', robots: { index: false } };

export default function DisabledPage() {
  return (
    <main className="ppwrap" style={{ paddingTop: 24 }}>
      <div className="pp" style={{ padding: '36px 24px' }}>
        <Logo />
        <h1 style={{ fontSize: 28, marginTop: 20 }}>Este TAP está desactivado</h1>
        <p className="mute" style={{ marginTop: 10 }}>Su dueño lo ha desactivado (por ejemplo, porque lo ha perdido) o el código no existe. No se muestra ningún dato.</p>
        <Link className="btn sec wide" style={{ marginTop: 20 }} href="/">Qué es TAP</Link>
      </div>
    </main>
  );
}
