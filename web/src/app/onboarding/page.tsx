import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { getHasPassword, getMyProfile, getUserEmail, requireUserId } from '@/lib/dal';
import { SITE_HOST } from '@/lib/env';
import { OnboardingForm } from './OnboardingForm';

export const metadata: Metadata = { title: 'Crea tu perfil' };

export default async function OnboardingPage() {
  await requireUserId('/onboarding');
  if (await getMyProfile()) redirect('/salir');
  const email = (await getUserEmail()) ?? '';
  const suggested = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24);
  return (
    <main className="auth" style={{ maxWidth: 520 }}>
      <Logo />
      <h1 style={{ fontSize: 34, marginTop: 32 }}>Así te verán al abrir tu tarjeta</h1>
      <p className="mute" style={{ marginTop: 8 }}>Solo lo básico. Lo demás lo completas en el editor cuando quieras.</p>
      <OnboardingForm siteHost={SITE_HOST} suggested={suggested.length >= 3 ? suggested : ''} hasPassword={await getHasPassword()} />
    </main>
  );
}
