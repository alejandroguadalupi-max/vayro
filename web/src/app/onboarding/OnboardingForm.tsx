'use client';

import { useActionState, useState } from 'react';
import { createProfile, type OnboardingState } from './actions';
import { Submit } from '@/components/Submit';
import { handleProblem, normalizeHandle } from '@/lib/handle';

export function OnboardingForm({ siteHost, suggested }: { siteHost: string; suggested: string }) {
  const [state, action] = useActionState<OnboardingState, FormData>(createProfile, {});
  const v = state.values ?? {};
  const [handle, setHandle] = useState(v.handle ?? suggested);
  const problem = handle ? handleProblem(normalizeHandle(handle)) : null;
  const err = (f: string) => (state.field === f ? state.error : undefined);

  return (
    <form
      action={action}
      className="stack"
      style={{ marginTop: 28 }}
      onSubmit={(e) => {
        // La zona horaria del navegador decide cuándo cambia el modo programado.
        const tz = e.currentTarget.elements.namedItem('timezone') as HTMLInputElement | null;
        if (tz) tz.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
      }}
    >
      <input type="hidden" name="timezone" defaultValue="" />
      <label className="f">
        <span>Tu enlace</span>
        <div className="pre">
          <b>{siteHost}/@</b>
          <input className={`in ${problem || err('handle') ? 'err' : ''}`} name="handle" value={handle} onChange={(e) => setHandle(normalizeHandle(e.target.value))} autoCapitalize="none" autoComplete="off" required maxLength={24} />
        </div>
        <p className={problem || err('handle') ? 'errmsg' : 'hint'}>{err('handle') ?? problem ?? 'Tu URL permanente. Podrás cambiarla; la antigua redirige 90 días.'}</p>
      </label>
      <label className="f">
        <span>Nombre</span>
        <input className={`in ${err('display_name') ? 'err' : ''}`} name="display_name" defaultValue={v.display_name} autoComplete="name" required maxLength={60} />
        {err('display_name') && <p className="errmsg">{err('display_name')}</p>}
      </label>
      <label className="f">
        <span>Una frase que te represente (opcional)</span>
        <input className="in" name="tagline" defaultValue={v.tagline} maxLength={100} placeholder="Diseño cosas que se entienden a la primera." />
      </label>
      <label className="f">
        <span>Instagram (opcional)</span>
        <div className="pre"><b>@</b><input className={`in ${err('instagram') ? 'err' : ''}`} name="instagram" defaultValue={v.instagram} autoCapitalize="none" maxLength={40} /></div>
        {err('instagram') && <p className="errmsg">{err('instagram')}</p>}
      </label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>¿Cómo te presentas por defecto?</legend>
        {(['social', 'business'] as const).map((m) => (
          <label key={m} className="opt" style={{ cursor: 'pointer' }}>
            <input type="radio" name="default_view" value={m} defaultChecked={(v.default_view ?? 'social') === m} />
            <span><b>{m === 'social' ? 'Social' : 'Business'}</b><span className="mute small" style={{ display: 'block' }}>{m === 'social' ? 'Redes, sobre mí y rompehielos.' : 'Empresa, servicios, proyectos.'}</span></span>
          </label>
        ))}
      </fieldset>
      {state.error && !state.field && <p className="formerr" role="alert">{state.error}</p>}
      <Submit className="btn acc wide" pendingText="Creando tu perfil…" disabled={!!problem}>Crear mi perfil</Submit>
    </form>
  );
}
