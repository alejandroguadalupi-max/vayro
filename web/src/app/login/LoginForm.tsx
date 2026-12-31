'use client';

import { useActionState, useState } from 'react';
import { sendLink, signInPassword, verifyCode, type LoginState } from './actions';
import { Submit } from '@/components/Submit';

type Mode = 'password' | 'signup' | 'reset';

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>('password');
  const [sp, signIn] = useActionState<LoginState, FormData>(signInPassword, {});
  const [s1, send] = useActionState<LoginState, FormData>(sendLink, {});
  const [s2, verify] = useActionState<LoginState, FormData>(verifyCode, {});
  const [email, setEmail] = useState('');

  if (s1.sent) {
    return (
      <div>
        <h1 style={{ fontSize: 36 }}>Revisa tu correo</h1>
        <p className="mute" style={{ marginTop: 10 }}>
          Hemos enviado un código a <b>{s1.email}</b>. Escríbelo aquí (o abre el enlace del email en este dispositivo).
        </p>
        <form action={verify} className="stack" style={{ marginTop: 24 }}>
          <input type="hidden" name="email" value={s1.email} />
          <label className="f">
            <span>Código</span>
            <input className="in" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,8}" maxLength={8} required autoFocus style={{ letterSpacing: 6, fontSize: 22 }} />
          </label>
          {s2.error && <p className="formerr" role="alert">{s2.error}</p>}
          <Submit className="btn acc wide" pendingText="Comprobando…">{mode === 'signup' ? 'Crear mi cuenta' : 'Entrar'}</Submit>
        </form>
        <form action={send} style={{ marginTop: 12 }}>
          <input type="hidden" name="email" value={s1.email} />
          <input type="hidden" name="next" value={next} />
          {mode === 'reset' && <input type="hidden" name="reset" value="1" />}
          <Submit className="btn ghost" pendingText="Enviando…">Reenviar código</Submit>
        </form>
      </div>
    );
  }

  if (mode === 'password') {
    return (
      <div>
        <h1 style={{ fontSize: 40 }}>Entra en Vayro</h1>
        <p className="mute" style={{ marginTop: 10 }}>Con tu email y tu contraseña. La sesión se queda guardada en este móvil.</p>
        <form action={signIn} className="stack" style={{ marginTop: 28 }}>
          <input type="hidden" name="next" value={next} />
          <label className="f">
            <span>Email</span>
            <input className="in" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" />
          </label>
          <label className="f">
            <span>Contraseña</span>
            <input className="in" name="password" type="password" autoComplete="current-password" required />
          </label>
          {sp.error && <p className="formerr" role="alert">{sp.error}</p>}
          <Submit className="btn acc wide" pendingText="Entrando…">Entrar</Submit>
        </form>
        <div className="authalt">
          <button type="button" className="btn sec wide" onClick={() => setMode('signup')}>Crear una cuenta nueva</button>
          <button type="button" className="linkbtn" onClick={() => setMode('reset')}>¿Olvidaste la contraseña o aún no tienes? Entra con un código</button>
        </div>
      </div>
    );
  }

  const signup = mode === 'signup';
  return (
    <div>
      <h1 style={{ fontSize: 40 }}>{signup ? 'Crea tu Vayro' : 'Entra con un código'}</h1>
      <p className="mute" style={{ marginTop: 10 }}>
        {signup ? 'Te enviamos un código para comprobar tu email. Después eliges tu contraseña.' : 'Te enviamos un código al email. Al entrar podrás crear una contraseña nueva.'}
      </p>
      <form action={send} className="stack" style={{ marginTop: 28 }}>
        <input type="hidden" name="next" value={next} />
        {!signup && <input type="hidden" name="reset" value="1" />}
        <label className="f">
          <span>Email</span>
          <input className="in" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" />
        </label>
        {s1.error && <p className="formerr" role="alert">{s1.error}</p>}
        <Submit className="btn acc wide" pendingText="Enviando…">Enviarme el código</Submit>
      </form>
      <div className="authalt">
        <button type="button" className="linkbtn" onClick={() => setMode('password')}>Ya tengo contraseña: entrar</button>
      </div>
      {signup && (
        <p className="small mute" style={{ marginTop: 20 }}>
          Al continuar aceptas los términos y la política de privacidad. Edad mínima: 14 años. Night solo para mayores de 18.
        </p>
      )}
    </div>
  );
}
