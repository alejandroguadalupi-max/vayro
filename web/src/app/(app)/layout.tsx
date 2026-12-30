import Link from 'next/link';
import { ViewTransition } from 'react';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { NavLinks, TabBar } from '@/components/NavLinks';
import { requireProfile } from '@/lib/dal';
import { activeView, VIEW_LABEL } from '@/lib/profile';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const view = activeView(profile);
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
            <Link className="modepill" href="/modos" aria-label={`Modo activo: ${VIEW_LABEL[view]}`}>
              <span className={`dot ${view}`} />
              {VIEW_LABEL[view]}
            </Link>
          )}
          <Link className="btn sm sec" href="/qr" aria-label="Mi tarjeta"><Icon name="qr" size={18} /><span className="hide-sm">Mi tarjeta</span></Link>
          <Link className="icobtn only-sm" href="/editor" aria-label="Editar mi perfil"><Icon name="user" /></Link>
          <Link className="icobtn" href="/ajustes" aria-label="Ajustes"><Icon name="gear" /></Link>
        </div>
      </header>
      <main>
        <ViewTransition default="vt-page">{children}</ViewTransition>
      </main>
      <TabBar />
    </div>
  );
}
