'use client';

import { useActionState, useState } from 'react';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { createLeague, joinLeague, type LeagueState } from './actions';

export function CreateLeagueForm() {
  const [s, action] = useActionState<LeagueState, FormData>(createLeague, {});
  return (
    <form action={action} className="stack">
      <label className="f"><span>Nombre de la liga</span><input className="in" name="name" maxLength={40} required placeholder="Los de siempre" /></label>
      {s.error && <p className="formerr" role="alert">{s.error}</p>}
      <Submit className="btn acc wide" pendingText="Creando…">Crear liga</Submit>
    </form>
  );
}

export function JoinLeagueForm({ code }: { code: string }) {
  const [s, action] = useActionState<LeagueState, FormData>(joinLeague, {});
  return (
    <form action={action} className="stack">
      <label className="f">
        <span>Código de invitación</span>
        <input className="in" name="code" maxLength={6} required defaultValue={code} autoCapitalize="characters" autoComplete="off" style={{ letterSpacing: 4, textTransform: 'uppercase' }} />
      </label>
      {s.error && <p className="formerr" role="alert">{s.error}</p>}
      <Submit className="btn wide" pendingText="Uniéndote…">Unirme</Submit>
    </form>
  );
}

export function ShareInvite({ url, code, name }: { url: string; code: string; name: string }) {
  const [done, setDone] = useState(false);
  const text = `Únete a mi liga «${name}» en Vayro: ${url} (código ${code})`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: `Liga ${name}`, text, url });
      else {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }
    } catch {}
  }
  return (
    <button type="button" className="btn acc" onClick={share}>
      <Icon name={done ? 'check' : 'send'} />
      {done ? 'Copiado' : 'Invitar amigos'}
    </button>
  );
}
