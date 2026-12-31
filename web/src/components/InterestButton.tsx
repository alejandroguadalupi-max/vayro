'use client';

import { useActionState } from 'react';
import { toggleInterest, type InterestResult } from '@/app/(app)/actions';
import { Icon } from './Icon';
import { Submit } from './Submit';

/** Interés privado: nadie ve quién le ha marcado; solo cuando es mutuo os avisamos a los dos. */
export function InterestButton({ contactId, name, initial }: { contactId: string; name: string; initial: InterestResult }) {
  const [s, action] = useActionState(toggleInterest, initial);
  const who = name.split(' ')[0];
  return (
    <form action={action} className={`interest ${s.mutual ? 'mutual' : s.marked ? 'marked' : ''}`}>
      <input type="hidden" name="contact" value={contactId} />
      <span className="int-ic" aria-hidden><Icon name={s.mutual ? 'spark' : 'heart'} /></span>
      <span className="int-t">
        <b>{s.mutual ? `Es mutuo con ${who}` : s.marked ? 'Marcado en privado' : `¿Te gustaría volver a ver a ${who}?`}</b>
        <span>
          {s.mutual
            ? 'Los dos queréis volver a veros. Ahora ya lo sabéis: escríbele.'
            : s.marked
              ? `${who} no lo sabe. Si también lo marca, os avisamos a los dos a la vez.`
              : `Es privado: ${who} solo se entera si también lo marca.`}
        </span>
        {s.error && <span className="formerr" role="alert">{s.error}</span>}
      </span>
      {!s.mutual && (
        <Submit className={`btn sm ${s.marked ? 'ghost' : 'acc'}`} pendingText="…">
          {s.marked ? 'Retirar' : 'Me gustaría'}
        </Submit>
      )}
    </form>
  );
}
