import Link from 'next/link';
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
          <Link className="modepill" href="/modos" aria-label={`Modo activo: ${VIEW_LABEL[view]}`}>
            <span className={`dot ${view}`} />
            {VIEW_LABEL[view]}
          </Link>
          <Link className="btn sm sec" href={`/@${profile.handle}`}>Mi perfil</Link>
        </div>
      </header>
      <main>{children}</main>
      <TabBar />
    </div>
  );
}
