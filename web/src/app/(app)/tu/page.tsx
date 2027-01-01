import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { signOut } from '../actions';
import { TuForm } from './TuForm';

export const metadata: Metadata = { title: 'Tú' };

export default async function TuPage() {
  const me = await requireProfile('/tu');
  const social = ((me as { social?: Record<string, string> }).social ?? {}) as Record<string, string>;
  return (
    <div className="wrap page tupage" style={{ maxWidth: 520 }}>
      <TuForm id={me.id} initial={{ name: me.display_name || '', ig: social.instagram ?? '', photo: me.photo_url }} />
      <nav className="tu-more">
        <Link href="/ajustes"><Icon name="gear" size={18} /><span>Cuenta y privacidad</span><Icon name="chev" size={16} /></Link>
        <Link href="/avisos"><Icon name="bell" size={18} /><span>Avisos</span><Icon name="chev" size={16} /></Link>
      </nav>
      <form action={signOut} className="tu-out"><Submit className="btn ghost" pendingText="Saliendo…">Cerrar sesión</Submit></form>
    </div>
  );
}
