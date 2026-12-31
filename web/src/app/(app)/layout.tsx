import Link from 'next/link';
import { ViewTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { LiveBadge, LiveProvider } from '@/components/Live';
import { Logo } from '@/components/Logo';
import { ModeSwitch, ModeTheme } from '@/components/ModeSwitch';
import { modeScript } from '@/lib/mode';
import { NavLinks, TabBar } from '@/components/NavLinks';
import { requireProfile } from '@/lib/dal';
import { activeView } from '@/lib/profile';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Perfil y avisos a la vez, no uno detrás de otro.
  const [profile, unread] = await Promise.all([
    requireProfile(),
    createClient().then((sb) => sb.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)).then((r) => r.count ?? 0),
  ]);
  const view = activeView(profile);
  const name = profile.display_name || profile.handle;
  return (
    <div className={`app mode-${view}`}>
      <script dangerouslySetInnerHTML={{ __html: modeScript(view) }} />
      <ModeTheme view={view} />
      <header className="top">
        <div className="wrap">
          <Logo href="/panel" />
          <NavLinks view={view} />
          <span className="grow" />
          {profile.paused ? (
            <Link className="modepill paused" href="/ajustes#pausa" aria-label="Tu Vayro está en pausa"><Icon name="pause" size={14} />En pausa</Link>
          ) : (
            <ModeSwitch view={view} />
          )}
          <Link className="icobtn bellbtn" href="/avisos" aria-label={unread ? `Avisos: ${unread} sin leer` : 'Avisos'}>
            <Icon name="bell" />
            <LiveBadge kind="notifications" initial={unread} />
          </Link>
          <Link className="mebtn" href="/ajustes" aria-label="Tu cuenta y ajustes">
            <Avatar name={name} photoUrl={profile.photo_url} />
          </Link>
        </div>
      </header>
      <main>
        <ViewTransition default="vt-page">{children}</ViewTransition>
      </main>
      <TabBar view={view} />
      <LiveProvider me={profile.id} initialUnread={unread} />
    </div>
  );
}
