'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './Icon';

const LINKS = [
  { href: '/panel', label: 'Panel', icon: 'home' },
  { href: '/editor', label: 'Perfil', icon: 'user' },
  { href: '/modos', label: 'Modos', icon: 'clock' },
  { href: '/contactos', label: 'Contactos', icon: 'people' },
  { href: '/ajustes', label: 'Ajustes', icon: 'gear' },
] as const satisfies readonly { href: string; label: string; icon: IconName }[];

const isOn = (path: string, href: string) => path === href || path.startsWith(href + '/');

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="main" aria-label="Principal">
      {LINKS.map((l) => (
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
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l.href) ? 'on' : ''}>
          <Icon name={l.icon} />
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
