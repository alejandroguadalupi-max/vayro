import Link from 'next/link';
import { ViewTransition } from 'react';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { NavLinks, TabBar } from '@/components/NavLinks';
import { ThemeToggle } from '@/components/ThemeToggle';
import { requireProfile } from '@/lib/dal';
import { activeView, VIEW_LABEL } from '@/lib/profile';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const view = activeView(profile);
  const supabase = await createClient();
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  const unread = count ?? 0;
  return (
    <div className="app">
      <header className="top">
        <div className="wrap">
          <Logo href="/panel" />
          <NavLinks />
          <span className="grow" />
          {profile.paused ? (
            <Link className="modepill paused" href="/panel" aria-label="Tu Vayro está en pausa"><Icon name="pause" size={14} />En pausa</Link>
          ) : (
            <Link className="modepill" href="/panel" aria-label={`Modo activo: ${VIEW_LABEL[view]}`}>
              <span className={`dot ${view}`} />
              {VIEW_LABEL[view]}
            </Link>
          )}
          <Link className="btn sm sec" href="/qr" aria-label="Mi tarjeta"><Icon name="qr" size={18} /><span className="hide-sm">Mi tarjeta</span></Link>
          <Link className="icobtn bellbtn" href="/avisos" aria-label={unread ? `Avisos: ${unread} sin leer` : 'Avisos'}>
            <Icon name="bell" />
            {unread > 0 && <b className="badge">{unread > 9 ? '9+' : unread}</b>}
          </Link>
          <ThemeToggle />
          <Link className="icobtn setbtn" href="/ajustes" aria-label="Ajustes"><Icon name="sliders" /></Link>
        </div>
      </header>
      <main>
        <ViewTransition default="vt-page">{children}</ViewTransition>
      </main>
      <TabBar />
    </div>
  );
}
