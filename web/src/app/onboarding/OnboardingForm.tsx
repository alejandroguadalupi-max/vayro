'use client';

import { useActionState, useState } from 'react';
import { createProfile, type OnboardingState } from './actions';
import { Submit } from '@/components/Submit';
import { handleProblem, normalizeHandle } from '@/lib/handle';

export function OnboardingForm({ siteHost, suggested, hasPassword }: { siteHost: string; suggested: string; hasPassword: boolean }) {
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
      <label className="f">
        <span>Teléfono (opcional)</span>
        <input className={`in ${err('phone') ? 'err' : ''}`} name="phone" type="tel" defaultValue={v.phone} autoComplete="tel" maxLength={24} placeholder="+34 600 000 000" />
        {err('phone') && <p className="errmsg">{err('phone')}</p>}
      </label>
      <label className="row small" style={{ gap: 10, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <input type="checkbox" name="show_phone" defaultChecked={v.show_phone !== undefined ? v.show_phone === 'on' : true} style={{ width: 20, height: 20, marginTop: 2, flex: 'none' }} />
        <span>Que quien intercambie tarjetas conmigo vea mi número. Luego puedes elegir en qué modo se ve.</span>
      </label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>¿Cómo te presentas por defecto?</legend>
        {(['night', 'business'] as const).map((m) => (
          <label key={m} className="opt" style={{ cursor: 'pointer' }}>
            <input type="radio" name="default_view" value={m} defaultChecked={(v.default_view === 'business' ? 'business' : 'night') === m} />
            <span><b>{m === 'night' ? 'Night' : 'Business'}</b><span className="mute small" style={{ display: 'block' }}>{m === 'night' ? 'Para salir: redes, sobre ti, rompehielos y un juego para conocerte.' : 'Para el trabajo: empresa, servicios, proyectos.'}</span></span>
          </label>
        ))}
      </fieldset>
      {!hasPassword && (
        <label className="f">
          <span>Elige una contraseña</span>
          <input className={`in ${err('password') ? 'err' : ''}`} type="password" name="password" autoComplete="new-password" minLength={8} maxLength={72} required />
          <p className={err('password') ? 'errmsg' : 'hint'}>{err('password') ?? 'Mínimo 8 caracteres. Con ella entrarás sin esperar códigos.'}</p>
        </label>
      )}
      {state.error && !state.field && <p className="formerr" role="alert">{state.error}</p>}
      <Submit className="btn acc wide" pendingText="Creando tu perfil…" disabled={!!problem}>Crear mi perfil</Submit>
    </form>
  );
}
