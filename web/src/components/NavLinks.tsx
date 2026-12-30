'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './Icon';

const DESKTOP = [
  { href: '/panel', label: 'Panel' },
  { href: '/contactos', label: 'Contactos' },
  { href: '/calendario', label: 'Calendario' },
  { href: '/liga', label: 'Liga' },
  { href: '/editor', label: 'Perfil' },
  { href: '/modos', label: 'Modos' },
] as const;

const TABS = [
  { href: '/panel', label: 'Inicio', icon: 'home' },
  { href: '/contactos', label: 'Contactos', icon: 'people' },
  { href: '/escanear', label: 'Escanear', icon: 'scan', main: true },
  { href: '/calendario', label: 'Calendario', icon: 'cal' },
  { href: '/liga', label: 'Liga', icon: 'trophy' },
] as const satisfies readonly { href: string; label: string; icon: IconName; main?: boolean }[];

const isOn = (path: string, href: string) => path === href || path.startsWith(href + '/');

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="main" aria-label="Principal">
      {DESKTOP.map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l.href) ? 'on' : ''} aria-current={isOn(path, l.href) ? 'page' : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Navegación">
      {TABS.map((l) => (
        <Link key={l.href} href={l.href} className={`${isOn(path, l.href) ? 'on' : ''} ${'main' in l ? 'tapbtn' : ''}`} aria-current={isOn(path, l.href) ? 'page' : undefined}>
          {'main' in l ? <span className="c"><Icon name={l.icon} /></span> : <Icon name={l.icon} />}
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
