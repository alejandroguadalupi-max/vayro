import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ProfileView } from '@/components/ProfileView';
import { Logo } from '@/components/Logo';
import { getMyProfile, getUserId } from '@/lib/dal';
import { TURNSTILE_SITE_KEY } from '@/lib/env';
import { activeView } from '@/lib/profile';
import { PausedCard } from '@/components/PausedCard';
import { resolveProfile } from '@/lib/public-profile';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { verifyTapToken } from '@/lib/tokens';
import { PublicActions, ReportButton, type Viewer } from './PublicActions';

type Params = { params: Promise<{ handle: string }>; searchParams: Promise<{ via?: string; t?: string; guardar?: string; intercambiar?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = await resolveProfile((await params).handle);
  if (r.kind !== 'found') return { title: 'Perfil no encontrado', robots: { index: false } };
  if (r.row.paused) return { title: 'Vayro en pausa', robots: { index: false, follow: false } };
  return {
    title: r.pub.name || `@${r.row.handle}`,
    description: r.pub.tagline || 'Tarjeta Vayro',
    // Los perfiles no se indexan: se comparten en persona, no en buscadores.
    robots: { index: false, follow: false },
  };
}

export default async function PublicProfilePage({ params, searchParams }: Params) {
  const { handle } = await params;
  const sp = await searchParams;
  const r = await resolveProfile(handle);
  if (r.kind === 'moved') {
    const q = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === 'string') as [string, string][]).toString();
    redirect(`/@${r.handle}${q ? `?${q}` : ''}`);
  }
  if (r.kind === 'missing') notFound();

  const { row, pub, view } = r;
  const via = sp.via === 'nfc' || sp.via === 'qr' ? sp.via : 'link';
  const t = typeof sp.t === 'string' ? sp.t.slice(0, 80) : '';

  const uid = await getUserId();
  const me = uid ? await getMyProfile() : null;
  const isOwner = me?.id === row.id;
  if (row.paused && !isOwner) return <PausedCard />;
  const viewer: Viewer = !uid ? { kind: 'anon' } : !me ? { kind: 'nouser-profile' } : { kind: 'member', myView: activeView(me), name: me.display_name || me.handle };

  let saved: { id: string; since: string } | null = null;
  if (me && !isOwner) {
    const supabase = await createClient();
    const { data } = await supabase.from('contacts').select('id, created_at').eq('linked_profile_id', row.id).maybeSingle();
    saved = data ? { id: data.id as string, since: data.created_at as string } : null;
  }

  if (!isOwner && row.visit_counter) {
    await createAdminClient().rpc('count_visit', { p_profile: row.id, p_view: view }).then(() => undefined, () => undefined);
  }

  let sendBlockedReason: string | null = null;
  if (row.request_policy === 'nobody') sendBlockedReason = 'Ahora mismo no acepta solicitudes.';
  else if (row.request_policy === 'aftertap' && !verifyTapToken(row.id, t)) sendBlockedReason = 'Para enviarle tu contacto, escanea su funda o su QR en persona.';
  const firstName = (pub.name || row.handle).split(' ')[0];

  return (
    <main className={`ppwrap ${view === 'night' ? 'night' : ''}`}>
      <div className="ppbar">
        <Logo />
        {isOwner && <Link className="btn sm sec" href="/editor">Editar</Link>}
      </div>
      {isOwner && row.paused && (
        <div className="ppbar" style={{ paddingTop: 0 }}>
          {row.paused ? (
            <span className="notice warn" style={{ width: '100%' }}>Tu Vayro está en pausa: quien toque tu funda o abra este enlace solo ve un aviso. <Link href="/panel">Reactivar</Link></span>
          ) : null}
        </div>
      )}
      <ProfileView
        pub={pub}
        actions={
          isOwner ? undefined : (
            <PublicActions
              handle={row.handle}
              firstName={firstName}
              name={pub.name || row.handle}
              view={view}
              viewer={viewer}
              saved={saved}
              canSend={!sendBlockedReason}
              sendBlockedReason={sendBlockedReason}
              t={t}
              via={via}
              turnstileKey={TURNSTILE_SITE_KEY}
              autoExchange={sp.intercambiar === '1'}
              scanned={sp.guardar === '1'}
            />
          )
        }
      />
      {!isOwner && (
        <div className="ppfoot">
          <ReportButton handle={row.handle} />
        </div>
      )}
    </main>
  );
}
