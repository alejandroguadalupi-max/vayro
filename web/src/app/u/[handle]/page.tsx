import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ProfileView } from '@/components/ProfileView';
import { Logo } from '@/components/Logo';
import { getMyProfile, getUserId } from '@/lib/dal';
import { TURNSTILE_SITE_KEY } from '@/lib/env';
import { activeView, VIEW_LABEL } from '@/lib/profile';
import { PausedCard } from '@/components/PausedCard';
import { resolveProfile } from '@/lib/public-profile';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { verifyTapToken } from '@/lib/tokens';
import { PublicActions, ReportButton, type Viewer } from './PublicActions';
import { InterestButton } from '@/components/InterestButton';
import { Icon } from '@/components/Icon';
import { interestWith, type InterestState } from '@/lib/interest';
import { characterFor } from '@/lib/night';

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
  let interest: InterestState | null = null;
  if (me && !isOwner) {
    const supabase = await createClient();
    const { data } = await supabase.from('contacts').select('id, created_at').eq('linked_profile_id', row.id).maybeSingle();
    saved = data ? { id: data.id as string, since: data.created_at as string } : null;
    const savedId = saved?.id;
    if (savedId && view === 'night') interest = await interestWith(supabase, row.id);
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
      {isOwner && (
        <div className="ppbar" style={{ paddingTop: 0 }}>
          {row.paused ? (
            <span className="notice warn" style={{ width: '100%' }}>Tu Vayro está en pausa: quien toque tu funda o abra este enlace solo ve un aviso. <Link href="/panel">Reactivar</Link></span>
          ) : (
            <span>Esto es lo que ve ahora quien toca tu funda: modo {VIEW_LABEL[view]}.</span>
          )}
        </div>
      )}
      <ProfileView
        pub={pub}
        draw={isOwner ? undefined : { ownerCardId: characterFor(row.id).id, viewerCardId: me ? characterFor(me.id).id : null }}
        actions={
          isOwner ? undefined : (
            <PublicActions
              handle={row.handle}
              firstName={firstName}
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
      {!isOwner && view === 'night' && (
        <div className="ppint">
          {saved && interest ? (
            <InterestButton contactId={saved.id} name={pub.name || row.handle} initial={interest} />
          ) : (
            <Link className="interest tease" href={me ? `/@${row.handle}?intercambiar=1` : `/login?next=${encodeURIComponent(`/@${row.handle}?intercambiar=1`)}`}>
              <span className="int-ic" aria-hidden><Icon name="heart" /></span>
              <span className="int-t">
                <b>¿Te gustaría volver a ver a {firstName}?</b>
                <span>{me ? 'Intercambiad las tarjetas y márcalo en privado.' : 'Crea tu Vayro gratis, intercambiad las tarjetas y márcalo en privado.'} {firstName} solo se entera si también quiere volver a verte.</span>
              </span>
              <Icon name="chev" />
            </Link>
          )}
        </div>
      )}
      <div className="ppfoot">
        <p>Nadie sabe que has abierto esta tarjeta. Vayro no registra quién la ve.</p>
        <p style={{ marginTop: 6 }}>
          <Link href="/">Crea tu tarjeta Vayro gratis</Link> · <ReportButton handle={row.handle} />
        </p>
      </div>
    </main>
  );
}
