'use client';

import { useActionState } from 'react';
import { sendLink, verifyCode, type LoginState } from './actions';
import { Submit } from '@/components/Submit';

export function LoginForm({ next }: { next: string }) {
  const [s1, send] = useActionState<LoginState, FormData>(sendLink, {});
  const [s2, verify] = useActionState<LoginState, FormData>(verifyCode, {});

  if (s1.sent) {
    return (
      <div>
        <h1 style={{ fontSize: 36 }}>Revisa tu correo</h1>
        <p className="mute" style={{ marginTop: 10 }}>
          Hemos enviado un enlace de acceso a <b>{s1.email}</b>. Ábrelo en este dispositivo, o escribe aquí el código de 6 cifras del email.
        </p>
        <form action={verify} className="stack" style={{ marginTop: 24 }}>
          <input type="hidden" name="email" value={s1.email} />
          <label className="f">
            <span>Código</span>
            <input className="in" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required style={{ letterSpacing: 6, fontSize: 22 }} />
          </label>
          {s2.error && <p className="formerr" role="alert">{s2.error}</p>}
          <Submit className="btn acc wide" pendingText="Comprobando…">Entrar</Submit>
        </form>
        <form action={send} style={{ marginTop: 12 }}>
          <input type="hidden" name="email" value={s1.email} />
          <input type="hidden" name="next" value={next} />
          <Submit className="btn ghost" pendingText="Enviando…">Reenviar email</Submit>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: 40 }}>Entra en TAP</h1>
      <p className="mute" style={{ marginTop: 10 }}>Sin contraseñas. Si es tu primera vez, se crea tu cuenta.</p>
      <form action={send} className="stack" style={{ marginTop: 28 }}>
        <input type="hidden" name="next" value={next} />
        <label className="f">
          <span>Email</span>
          <input className="in" name="email" type="email" autoComplete="email" required defaultValue={s1.email} placeholder="tu@email.com" />
        </label>
        {s1.error && <p className="formerr" role="alert">{s1.error}</p>}
        <Submit className="btn acc wide" pendingText="Enviando…">Enviarme el enlace de acceso</Submit>
      </form>
      <p className="small mute" style={{ marginTop: 20 }}>
        Al continuar aceptas los términos y la política de privacidad. Edad mínima: 14 años. Night y “Qué busco” solo para mayores de 18.
      </p>
    </div>
  );
}
