import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { NewContactForm } from './NewContactForm';

export const metadata: Metadata = { title: 'Añadir contacto' };

export default async function NewContactPage() {
  const me = await requireProfile('/contactos/nuevo');
  return (
    <div className="wrap page" style={{ maxWidth: 560 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Contactos</Link>
      <h1 style={{ fontSize: 34, marginTop: 12 }}>Añadir contacto</h1>
      <p className="mute" style={{ marginTop: 8 }}>Para gente que no tiene TAP: pega su enlace y guarda el contexto.</p>
      <NewContactForm categories={me.categories} />
    </div>
  );
}
