'use client';

import { useActionState, useState } from 'react';
import { Submit } from '@/components/Submit';
import { handleProblem, normalizeHandle } from '@/lib/handle';
import { changeHandle, claimDevice, deleteAccount, savePrivacy, type State } from './actions';

const Msg = ({ s }: { s: State }) => (s.error ? <p className="formerr" role="alert">{s.error}</p> : s.ok ? <p className="formok" role="status">{s.ok}</p> : null);

export function HandleForm({ current, siteHost }: { current: string; siteHost: string }) {
  const [s, action] = useActionState<State, FormData>(changeHandle, {});
  const [h, setH] = useState(current);
  const problem = h !== current ? handleProblem(h) : null;
  return (
    <form action={action} className="stack">
      <label className="f">
        <span>Tu enlace</span>
        <div className="pre"><b>{siteHost}/@</b><input className={`in ${problem ? 'err' : ''}`} name="handle" value={h} onChange={(e) => setH(normalizeHandle(e.target.value))} autoCapitalize="none" maxLength={24} /></div>
        <p className={problem ? 'errmsg' : 'hint'}>{problem ?? 'Si lo cambias, el antiguo redirige al nuevo durante 90 días. Tu funda no se ve afectada.'}</p>
      </label>
      <Msg s={s} />
      <div><Submit className="btn sec sm" disabled={!!problem || h === current}>Cambiar enlace</Submit></div>
    </form>
  );
}

const POLICIES = [
  ['anyone', 'Cualquiera que vea mi perfil', 'Más fácil de recibir, más riesgo de spam.'],
  ['aftertap', 'Solo tras tocar mi funda o escanear mi QR (2 h)', 'Recomendado. El enlace incluye un código temporal.'],
  ['nobody', 'Nadie', 'El botón “Enviarle el mío” desaparece de tu perfil.'],
] as const;

export function PrivacyForm({ policy, counter }: { policy: string; counter: boolean }) {
  const [s, action] = useActionState<State, FormData>(savePrivacy, {});
  return (
    <form action={action}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 600 }}>¿Quién puede enviarte su contacto?</legend>
        {POLICIES.map(([k, n, d]) => (
          <label key={k} className="opt" style={{ cursor: 'pointer' }}>
            <input type="radio" name="request_policy" value={k} defaultChecked={policy === k} />
            <span><b>{n}</b><span className="mute small" style={{ display: 'block' }}>{d}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="row between" style={{ marginTop: 16, flexWrap: 'nowrap', cursor: 'pointer' }}>
        <span><b style={{ fontWeight: 600 }}>Contador de visitas</b><span className="small mute" style={{ display: 'block' }}>Solo un total por semana. Nunca quién, cuándo ni desde dónde.</span></span>
        <span className="tg"><input type="checkbox" name="visit_counter" defaultChecked={counter} aria-label="Contador de visitas" /><i /></span>
      </label>
      <Msg s={s} />
      <div style={{ marginTop: 14 }}><Submit className="btn sec sm">Guardar privacidad</Submit></div>
    </form>
  );
}

export function ClaimForm({ code }: { code: string }) {
  const [s, action] = useActionState<State, FormData>(claimDevice, {});
  return (
    <form action={action}>
      <div className="grid2" style={{ gap: 10 }}>
        <input className="in" name="code" defaultValue={code} maxLength={6} placeholder="Código de la funda" aria-label="Código de la funda" autoCapitalize="characters" required />
        <input className="in" name="activation" maxLength={6} placeholder="Código de activación" aria-label="Código de activación" autoCapitalize="characters" autoComplete="off" required />
      </div>
      <p className="hint">Los dos códigos vienen en la tarjeta de la caja.</p>
      <Msg s={s} />
      <div style={{ marginTop: 10 }}><Submit className="btn sm" pendingText="Activando…">Activar funda</Submit></div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [s, action] = useActionState<State, FormData>(deleteAccount, {});
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="btn bad" onClick={() => setOpen(true)}>Eliminar mi cuenta</button>;
  return (
    <form action={action} className="stack">
      <p className="notice bad">Tu perfil deja de verse al instante y tus fundas quedan desactivadas. Se borran tu agenda y tus fotos. No se puede deshacer.</p>
      <label className="f"><span>Escribe ELIMINAR para confirmar</span><input className="in" name="confirm" autoComplete="off" /></label>
      <Msg s={s} />
      <div className="row"><button type="button" className="btn sec" onClick={() => setOpen(false)}>Cancelar</button><Submit className="btn bad" pendingText="Eliminando…">Eliminar definitivamente</Submit></div>
    </form>
  );
}
