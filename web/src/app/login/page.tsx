import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { getUserId } from '@/lib/dal';
import { safeNext } from '@/lib/next-path';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getUserId()) redirect(next);
  return (
    <main className="auth">
      <Logo />
      <div style={{ marginTop: 32 }}>
        {sp.error && <p className="notice bad" style={{ marginBottom: 16 }}>El enlace ha caducado o ya se usó. Pide uno nuevo.</p>}
        <LoginForm next={next} />
      </div>
    </main>
  );
}
