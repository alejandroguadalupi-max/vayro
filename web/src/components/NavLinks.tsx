'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import type { View } from '@/lib/profile';
import { Icon, type IconName } from './Icon';
import { LiveBadge } from './Live';

type Item = { href: string; label: string; icon: IconName; main?: boolean; badge?: 'chats' };

// Cada modo tiene su propia web: lo que no sirve en ese modo no aparece.
// Night con «Conocer gente»: salir + tarjeta, personas y chats. Sin él ('party'): solo salir.
const NAV: Record<View | 'party', Item[]> = {
  night: [
    { href: '/panel', label: 'Inicio', icon: 'home' },
    { href: '/salir', label: 'Salir', icon: 'pin' },
    { href: '/qr', label: 'Tarjeta', icon: 'qr', main: true },
    { href: '/contactos', label: 'Personas', icon: 'people' },
    { href: '/chats', label: 'Chats', icon: 'chat', badge: 'chats' },
  ],
  party: [
    { href: '/panel', label: 'Inicio', icon: 'home' },
    { href: '/salir', label: 'Salir', icon: 'pin' },
    { href: '/estados', label: 'Estado', icon: 'camera', main: true },
    { href: '/liga', label: 'Liga', icon: 'trophy' },
    { href: '/ajustes', label: 'Tú', icon: 'user' },
  ],
  business: [
    { href: '/panel', label: 'Inicio', icon: 'home' },
    { href: '/contactos', label: 'Contactos', icon: 'people' },
    { href: '/qr', label: 'Tarjeta', icon: 'qr', main: true },
    { href: '/escanear', label: 'Escanear', icon: 'scan' },
    { href: '/editor', label: 'Perfil', icon: 'user' },
  ],
};

const isOn = (path: string, href: string) => path === href || path.startsWith(href + '/');

/** Respuesta inmediata al tocar una pestaña, antes de que llegue la página. */
function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`pend ${pending ? 'on' : ''}`} />;
}

export function NavLinks({ view, meet = true }: { view: View; meet?: boolean }) {
  const path = usePathname();
  return (
    <nav className="main" aria-label="Principal">
      {NAV[view === 'night' && !meet ? 'party' : view].map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l.href) ? 'on' : ''} aria-current={isOn(path, l.href) ? 'page' : undefined}>
          {l.label}
          {l.badge && <LiveBadge kind={l.badge} />}
          <Pending />
        </Link>
      ))}
    </nav>
  );
}

export function TabBar({ view, meet = true }: { view: View; meet?: boolean }) {
  const path = usePathname();
  // En una conversación la barra estorba: fuera.
  if (/^\/chats\/[^/]+/.test(path)) return null;
  return (
    <nav className="tabs" aria-label="Navegación">
      {NAV[view === 'night' && !meet ? 'party' : view].map((l) => (
        <Link key={l.href} href={l.href} className={`${isOn(path, l.href) ? 'on' : ''} ${l.main ? 'tapbtn' : ''}`} aria-current={isOn(path, l.href) ? 'page' : undefined}>
          {l.main ? <span className="c"><Icon name={l.icon} /></span> : <span className="ti"><Icon name={l.icon} />{l.badge && <LiveBadge kind={l.badge} />}</span>}
          {l.label}
          <Pending />
        </Link>
      ))}
    </nav>
  );
}
