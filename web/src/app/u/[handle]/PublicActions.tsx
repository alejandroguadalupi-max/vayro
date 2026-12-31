'use client';

import Link from 'next/link';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { ContactName } from '@/components/ContactName';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Submit } from '@/components/Submit';
import { Turnstile } from '@/components/Turnstile';
import { VIEW_LABEL, type View } from '@/lib/profile';
import { exchangeCards, reportProfile, sendLite, type ActionState, type ExchangeState } from './actions';

/** Evento para abrir el envío de tarjeta desde otra parte de la página. */
const SEND_EVENT = 'vayro:send';

export type Viewer = { kind: 'anon' } | { kind: 'nouser-profile' } | { kind: 'member'; myView: View; name: string };

type Props = {
  handle: string;
  firstName: string;
  /** Nombre completo que muestra su tarjeta (para proponerlo al guardarla). */
  name: string;
  view: View;
  viewer: Viewer;
  /** Ya está en tu agenda: no se puede volver a guardar ni enviar. */
  saved: { id: string; since: string } | null;
  canSend: boolean;
  sendBlockedReason: string | null;
  t: string;
  via: 'nfc' | 'qr' | 'link';
  turnstileKey: string;
  /** Vuelve de iniciar sesión tras pulsar «Intercambiar»: se hace solo. */
  autoExchange?: boolean;
  /** Viene de escanear su QR desde Vayro. */
  scanned?: boolean;
};

const Done = ({ text, onClose }: { text: string; onClose: () => void }) => (
  <div>
    <p style={{ fontSize: 18 }}>{text}</p>
    <button type="button" className="btn sec wide" style={{ marginTop: 20 }} onClick={onClose}>Cerrar</button>
  </div>
);

/** Sin cuenta: solo nombre y una red. Con consentimiento y límites anti-spam. */
function LiteForm({ p, onClose, msg }: { p: Props; onClose: () => void; msg: string }) {
  const [s, action] = useActionState<ActionState, FormData>(sendLite, {});
  if (s.ok) return <Done text={s.message ?? 'Enviado.'} onClose={onClose} />;
  return (
    <>
      <p className="mute">Sin crear cuenta. Tarda 10 segundos.</p>
      <form action={action} className="stack" style={{ marginTop: 16 }}>
        <input type="hidden" name="handle" value={p.handle} />
        <input type="hidden" name="t" value={p.t} />
        <input type="hidden" name="via" value={p.via} />
        <label className="f"><span>Tu nombre</span><input className="in" name="name" autoComplete="given-name" maxLength={60} required /></label>
        <label className="f"><span>Instagram</span><div className="pre"><b>@</b><input className="in" name="instagram" autoCapitalize="none" maxLength={40} /></div></label>
        <label className="f"><span>o teléfono</span><input className="in" name="phone" type="tel" autoComplete="tel" maxLength={24} /></label>
        <label className="f"><span>Mensaje (opcional)</span><input className="in" name="message" maxLength={140} defaultValue={msg} placeholder="Para que se acuerde de ti" /></label>
        <label className="row small" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="checkbox" name="consent" style={{ width: 20, height: 20, marginTop: 2, flex: 'none' }} required />
          <span>Doy mi consentimiento para enviar estos datos a {p.firstName}. Vayro los guarda solo para entregárselos y los borra a los 30 días si no los acepta.</span>
        </label>
        <Turnstile siteKey={p.turnstileKey} />
        {s.error && <p className="formerr" role="alert">{s.error}</p>}
        <Submit className="btn acc wide" pendingText="Enviando…">Enviar</Submit>
      </form>
    </>
  );
}

/** Usuario con sesión: un toque guarda su tarjeta y le envía la tuya (la del modo activo). */
function Exchange({ p, viewer }: { p: Props; viewer: Extract<Viewer, { kind: 'member' }> }) {
  const [s, action] = useActionState<ExchangeState, FormData>(exchangeCards, {});
  const [ask, setAsk] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const auto = useRef(false);

  useEffect(() => {
    if (!p.autoExchange || auto.current || !form.current) return;
    auto.current = true;
    const fd = new FormData(form.current);
    startTransition(() => action(fd));
  }, [p.autoExchange, action]);

  useEffect(() => {
    const h = (e: Event) => setAsk(((e as CustomEvent).detail?.message as string | undefined)?.slice(0, 140) ?? '');
    window.addEventListener(SEND_EVENT, h);
    return () => window.removeEventListener(SEND_EVENT, h);
  }, []);

  if (s.ok) {
    return (
      <div className={`xdone ${s.already ? 'already' : ''}`} role="status">
        <span className="xdone-ic"><Icon name={s.already ? 'people' : 'check'} /></span>
        <p className="xdone-t">{s.message}</p>
        {s.contactId && !s.already && <ContactName id={s.contactId} initial={p.name} ask as="b" />}
        {s.contactId && (
          <div className="xdone-go">
            <Link className="btn acc wide" href={`/ruleta?c=${s.contactId}`}>😈 Girad la ruleta</Link>
            <Link className="btn sec wide" href={`/contactos/${s.contactId}`}>{s.already ? 'Ver su ficha' : 'Ir a su ficha'}<Icon name="chev" /></Link>
          </div>
        )}
      </div>
    );
  }

  const fields = (msg: string) => (
    <>
      <input type="hidden" name="handle" value={p.handle} />
      <input type="hidden" name="t" value={p.t} />
      <input type="hidden" name="via" value={p.via} />
      <input type="hidden" name="message" value={msg} />
    </>
  );

  return (
    <>
      <form ref={form} action={action} className="xform">
        {fields('')}
        <Submit className="btn acc wide xbtn" pendingText="Intercambiando…"><Icon name="send" />Intercambiar tarjetas</Submit>
        {s.error && <p className="formerr" role="alert">{s.error}</p>}
      </form>
      {ask !== null && (
        <Sheet title={`Intercambiar tarjetas con ${p.firstName}`} onClose={() => setAsk(null)}>
          <form action={(fd) => { setAsk(null); action(fd); }} className="stack">
            {fields(ask)}
            <p className="mute">Le llegará tu tarjeta {VIEW_LABEL[viewer.myView]} con este mensaje:</p>
            <p className="xmsg">“{ask}”</p>
            <Submit className="btn acc wide" pendingText="Intercambiando…"><Icon name="send" />Intercambiar</Submit>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function PublicActions(p: Props) {
  const [lite, setLite] = useState<string | null>(null);
  const { viewer, canSend } = p;

  useEffect(() => {
    if (p.saved && p.scanned) navigator.vibrate?.([30, 60, 30]);
  }, [p.saved, p.scanned]);

  useEffect(() => {
    if (viewer.kind === 'member' || !canSend) return;
    const h = (e: Event) => setLite(((e as CustomEvent).detail?.message as string | undefined)?.slice(0, 140) ?? '');
    window.addEventListener(SEND_EVENT, h);
    return () => window.removeEventListener(SEND_EVENT, h);
  }, [viewer.kind, canSend]);

  if (p.saved) {
    return (
      <div className="xdone already" role="status">
        <span className="xdone-ic"><Icon name="people" /></span>
        <p className="xdone-t">
          {p.scanned ? 'Ya habías guardado a ' : 'Ya tienes a '}<b>{p.firstName}</b> en tu agenda
          <span className="small mute" style={{ display: 'block', marginTop: 2 }}>Desde el {new Date(p.saved.since).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</span>
        </p>
        <div className="xdone-go">
          <Link className="btn acc wide" href={`/ruleta?c=${p.saved.id}`}>😈 Girad la ruleta</Link>
          <Link className="btn sec wide" href={`/contactos/${p.saved.id}`}>Ver su ficha<Icon name="chev" /></Link>
        </div>
      </div>
    );
  }

  if (viewer.kind === 'member') return <Exchange p={p} viewer={viewer} />;

  const back = `/@${p.handle}?${new URLSearchParams({ ...(p.t ? { t: p.t } : {}), via: p.via, intercambiar: '1' })}`;
  return (
    <>
      <div className="xform">
        <Link className="btn acc wide xbtn" href={viewer.kind === 'nouser-profile' ? '/onboarding' : `/login?next=${encodeURIComponent(back)}`}>
          <Icon name="send" />Intercambiar tarjetas
        </Link>
        <p className="small mute" style={{ textAlign: 'center' }}>
          {viewer.kind === 'nouser-profile' ? 'Termina tu perfil y se hace en un toque.' : 'Entra o crea tu Vayro gratis: quedáis guardados en la agenda del otro.'}
        </p>
        {canSend ? (
          <button type="button" className="btn ghost wide" onClick={() => setLite('')}>Enviarle mi contacto sin cuenta</button>
        ) : (
          p.sendBlockedReason && <p className="small mute" style={{ textAlign: 'center' }}>{p.sendBlockedReason}</p>
        )}
      </div>
      {lite !== null && (
        <Sheet title={`Envía tu contacto a ${p.firstName}`} onClose={() => setLite(null)}>
          <LiteForm p={p} onClose={() => setLite(null)} msg={lite} />
        </Sheet>
      )}
    </>
  );
}

const REASONS = [['impersonation', 'Suplanta a otra persona'], ['inappropriate', 'Contenido inapropiado'], ['spam', 'Spam o estafa'], ['minor', 'Es menor de edad'], ['other', 'Otro motivo']] as const;

export function ReportButton({ handle }: { handle: string }) {
  const [open, setOpen] = useState(false);
  const [s, action] = useActionState<ActionState, FormData>(reportProfile, {});
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Denunciar perfil</button>
      {open && (
        <Sheet title="Denunciar perfil" onClose={() => setOpen(false)}>
          {s.ok ? <Done text={s.message ?? ''} onClose={() => setOpen(false)} /> : (
            <form action={action} className="stack">
              <input type="hidden" name="handle" value={handle} />
              <p className="mute">Revisamos cada denuncia. El dueño no sabrá quién la envió.</p>
              {REASONS.map(([k, n]) => (
                <label key={k} className="opt" style={{ cursor: 'pointer' }}><input type="radio" name="reason" value={k} required /> {n}</label>
              ))}
              <label className="f"><span>Detalles (opcional)</span><textarea className="in" name="details" maxLength={500} style={{ minHeight: 70 }} /></label>
              {s.error && <p className="formerr" role="alert">{s.error}</p>}
              <Submit className="btn bad wide" pendingText="Enviando…">Enviar denuncia</Submit>
            </form>
          )}
        </Sheet>
      )}
    </>
  );
}
