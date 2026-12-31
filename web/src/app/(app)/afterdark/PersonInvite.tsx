'use client';

import { useFormStatus } from 'react-dom';
import { Avatar } from '@/components/Avatar';

/** Botón de una persona en «¿Con quién juegas?»: se nota al instante que la invitación sale. */
export function PersonInvite({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`ad-person ${pending ? 'sending' : ''}`} disabled={pending} aria-busy={pending}>
      <Avatar name={name} size="md" />
      <span>{pending ? 'Invitando…' : name.split(' ')[0]}</span>
    </button>
  );
}
