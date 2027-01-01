'use client';

import { useActionState, useState, useTransition } from 'react';
import { Confirm } from '@/components/Confirm';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { createLeague, joinLeague, leaveLeague, type LeagueState } from './actions';

/** Crear un grupo o unirse con el código de un amigo. */
export function LeagueForms({ code, open: startOpen }: { code?: string; open?: boolean }) {
  const [mode, setMode] = useState<'join' | 'create' | null>(code ? 'join' : startOpen ? 'create' : null);
  const [cs, create] = useActionState<LeagueState, FormData>(createLeague, {});
  const [js, join] = useActionState<LeagueState, FormData>(joinLeague, {});
  return (
    <div className="lgforms">
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={`btn ${mode === 'create' ? 'acc' : 'sec'}`} onClick={() => setMode('create')}><Icon name="plus" />Crear un grupo</button>
        <button type="button" className={`btn ${mode === 'join' ? 'acc' : 'sec'}`} onClick={() => setMode('join')}>Unirme con un código</button>
      </div>
      {mode === 'create' && (
        <form action={create} className="lgform">
          <input className="in" name="name" maxLength={40} placeholder="Los del jueves" aria-label="Nombre del grupo" required autoFocus />
          <Submit className="btn acc" pendingText="Creando…">Crear</Submit>
          {cs.error && <p className="formerr" role="alert">{cs.error}</p>}
        </form>
      )}
      {mode === 'join' && (
        <form action={join} className="lgform">
          <input className="in lgcode" name="code" defaultValue={code} maxLength={6} placeholder="ABC234" aria-label="Código del grupo" autoCapitalize="characters" autoComplete="off" required autoFocus={!code} />
          <Submit className="btn acc" pendingText="Entrando…">Entrar</Submit>
          {js.error && <p className="formerr" role="alert">{js.error}</p>}
        </form>
      )}
    </div>
  );
}

/** Invitar: compartir el enlace (o copiar el código). */
export function ShareLeague({ name, code, url }: { name: string; code: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = `Únete a «${name}» en Vayro y decidimos juntos dónde salimos. Código: ${code}`;
    try {
      if (navigator.share) return await navigator.share({ title: 'Vayro', text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <button type="button" className="lgshare" onClick={share}>
      <span>Código <b>{code}</b></span>
      <span className="lgshare-go">{copied ? <><Icon name="check" size={16} />Copiado</> : <><Icon name="send" size={16} />Invitar</>}</span>
    </button>
  );
}

/** Salir del grupo, con confirmación. */
export function LeaveGroup({ id, name }: { id: string; name: string }) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="lgleave">
      <button type="button" className="btn ghost sm" disabled={pending} onClick={() => setAsk(true)}>{pending ? 'Saliendo…' : 'Salir de este grupo'}</button>
      {ask && (
        <Confirm
          title={`¿Salir de «${name}»?`}
          text="Dejarás de ver quién sale, el chat y las fotos del grupo. Para volver necesitarás el código."
          action="Salir del grupo"
          onOk={() => start(async () => {
            const fd = new FormData();
            fd.set('id', id);
            await leaveLeague(fd);
          })}
          onClose={() => setAsk(false)}
        />
      )}
    </div>
  );
}
