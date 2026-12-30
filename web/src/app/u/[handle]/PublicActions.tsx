'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { SEND_EVENT } from '@/components/GameCard';
import { Icon } from '@/components/Icon';
import { Roulette } from '@/components/Roulette';
import { pairSeed } from '@/lib/night';
import { Sheet } from '@/components/Sheet';
import { Submit } from '@/components/Submit';
import { Turnstile } from '@/components/Turnstile';
import { VIEW_LABEL, VIEWS, type View } from '@/lib/profile';
import { reportProfile, saveToContacts, sendLite, sendMine, type ActionState } from './actions';

export type Viewer = { kind: 'anon' } | { kind: 'nouser-profile' } | { kind: 'member'; categories: string[]; myView: View; name: string; handle: string };

type Props = {
  handle: string;
  firstName: string;
  view: View;
  viewer: Viewer;
  savedId: string | null;
  canSend: boolean;
  sendBlockedReason: string | null;
  t: string;
  via: 'nfc' | 'qr' | 'link';
  turnstileKey: string;
  /** Viene de escanear su QR en Vayro: abre directamente el formulario de guardar. */
  autoSave?: boolean;
};

const Done = ({ text, onClose, seed }: { text: string; onClose: () => void; seed?: string }) => (
  <div>
    <p style={{ fontSize: 18 }}>{text}</p>
    {seed && <Roulette seed={seed} compact />}
    <button type="button" className="btn sec wide" style={{ marginTop: 20 }} onClick={onClose}>Cerrar</button>
  </div>
);

function LiteForm({ p, onClose, msg }: { p: Props; onClose: () => void; msg: string }) {
  const [s, action] = useActionState<ActionState, FormData>(sendLite, {});
  const [name, setName] = useState('');
  if (s.ok) return <Done text={s.message ?? 'Enviado.'} onClose={onClose} seed={p.view === 'night' && name.trim() ? pairSeed(p.firstName, name) : undefined} />;
  return (
    <>
      <p className="mute">Sin crear cuenta. Tarda 10 segundos.</p>
      <form action={action} className="stack" style={{ marginTop: 16 }}>
        <input type="hidden" name="handle" value={p.handle} />
        <input type="hidden" name="t" value={p.t} />
        <input type="hidden" name="via" value={p.via} />
        <label className="f"><span>Tu nombre</span><input className="in" name="name" autoComplete="given-name" maxLength={60} required value={name} onChange={(e) => setName(e.target.value)} /></label>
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
      <p className="small" style={{ marginTop: 14, textAlign: 'center' }}>
        <Link href={`/login?next=${encodeURIComponent(`/@${p.handle}`)}`}>O crea tu tarjeta Vayro gratis y envía la tuya completa</Link>
      </p>
    </>
  );
}

function MineForm({ p, onClose, msg }: { p: Props & { viewer: Extract<Viewer, { kind: 'member' }> }; onClose: () => void; msg: string }) {
  const [s, action] = useActionState<ActionState, FormData>(sendMine, {});
  if (s.ok) return <Done text={s.message ?? 'Enviado.'} onClose={onClose} seed={p.view === 'night' ? pairSeed(p.firstName, p.viewer.name) : undefined} />;
  return (
    <form action={action} className="stack">
      <p className="mute">Elige qué versión de ti le llega. No se comparte nada más.</p>
      <input type="hidden" name="handle" value={p.handle} />
      <input type="hidden" name="t" value={p.t} />
      <input type="hidden" name="via" value={p.via} />
      {VIEWS.map((v) => (
        <label key={v} className="opt" style={{ cursor: 'pointer' }}>
          <input type="radio" name="view" value={v} defaultChecked={v === p.view} />
          <span className={`dot ${v}`} /> <b>{VIEW_LABEL[v]}</b>
        </label>
      ))}
      <label className="f"><span>Mensaje (opcional)</span><input className="in" name="message" maxLength={140} defaultValue={msg} placeholder="Para que se acuerde de ti" /></label>
      {s.error && <p className="formerr" role="alert">{s.error}</p>}
      <Submit className="btn acc wide" pendingText="Enviando…">Enviar mi perfil</Submit>
      <p className="small mute" style={{ textAlign: 'center' }}>{p.firstName} decidirá si te guarda. Si no lo hace, no recibirás ningún aviso.</p>
    </form>
  );
}

function SaveForm({ p, categories, onClose, myName }: { p: Props; categories: string[]; onClose: () => void; myName: string }) {
  const [s, action] = useActionState<ActionState, FormData>(saveToContacts, {});
  if (s.ok) return (
    <div>
      <p style={{ fontSize: 18 }}>{s.message}</p>
      {p.view === 'night' && <Roulette seed={pairSeed(p.firstName, myName)} compact />}
      <div className="row" style={{ marginTop: 20 }}>
        <Link className="btn" href="/contactos">Ver mis contactos</Link>
        <button type="button" className="btn sec" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
  const def = p.view === 'business' ? 'Business' : categories.includes('Fiesta') ? 'Fiesta' : 'Social';
  return (
    <form action={action}>
      <input type="hidden" name="handle" value={p.handle} />
      <input type="hidden" name="via" value={p.via} />
      <p className="small mute" style={{ marginTop: 0 }}>Se guarda su tarjeta entera (lo que muestra ahora) en tu agenda, dentro de la categoría que elijas.</p>
      <p className="sec-t" style={{ marginTop: 14 }}>¿De qué lo conoces?</p>
      <div className="chips">
        {categories.map((c) => (
          <label key={c} className="chip" style={{ cursor: 'pointer' }}>
            <input type="radio" name="category" value={c} defaultChecked={c === def || (!categories.includes(def) && c === categories[0])} style={{ margin: 0 }} />
            {c}
          </label>
        ))}
      </div>
      <label className="f" style={{ marginTop: 14 }}><span>Dónde</span><input className="in" name="place" maxLength={120} placeholder="Bar, evento, ciudad…" /></label>
      <label className="f" style={{ marginTop: 12 }}><span>Nota rápida</span><textarea className="in" name="note" maxLength={4000} placeholder="¿De qué hablasteis?" style={{ minHeight: 70 }} /></label>
      <p className="sec-t">¿Te lo recordamos?</p>
      <div className="chips">
        {([['No', 0], ['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7]] as const).map(([n, d]) => (
          <label key={n} className="chip" style={{ cursor: 'pointer' }}>
            <input type="radio" name="remind_in" value={d} defaultChecked={d === 0} style={{ margin: 0 }} />
            {n}
          </label>
        ))}
      </div>
      {s.error && <p className="formerr" role="alert">{s.error}</p>}
      <div style={{ marginTop: 20 }}><Submit className="btn acc wide">Guardar</Submit></div>
      <p className="small mute" style={{ marginTop: 10, textAlign: 'center' }}>Su tarjeta se mantiene viva: si cambia algo, lo verás desde tu agenda.</p>
    </form>
  );
}

export function PublicActions(p: Props) {
  const [open, setOpen] = useState<null | 'send' | 'save'>(p.autoSave && !p.savedId ? 'save' : null);
  const [msg, setMsg] = useState('');
  const close = () => setOpen(null);
  const night = p.view === 'night';
  const { canSend } = p;
  useEffect(() => {
    const h = (e: Event) => {
      if (!canSend) return;
      setMsg(((e as CustomEvent).detail?.message as string | undefined)?.slice(0, 140) ?? '');
      setOpen('send');
    };
    window.addEventListener(SEND_EVENT, h);
    return () => window.removeEventListener(SEND_EVENT, h);
  }, [canSend]);
  return (
    <>
      <div className="acts">
        <a className={`btn ${night ? 'acc' : ''}`} href={`/@${p.handle}/vcard`}><Icon name="phone" />Guardar contacto</a>
        {p.canSend ? (
          <button type="button" className="btn sec" onClick={() => { setMsg(''); setOpen('send'); }}><Icon name="send" />Enviarle el mío</button>
        ) : (
          <button type="button" className="btn sec" disabled title={p.sendBlockedReason ?? ''}>Enviarle el mío</button>
        )}
        {p.savedId ? (
          <Link className="btn sec" style={{ gridColumn: '1/-1' }} href={`/contactos/${p.savedId}`}><Icon name="check" />Guardado en tu agenda Vayro</Link>
        ) : (
          <button type="button" className="btn sec" style={{ gridColumn: '1/-1' }} onClick={() => setOpen('save')}><Icon name="plus" />Guardar su tarjeta en Vayro</button>
        )}
      </div>
      {!p.canSend && p.sendBlockedReason && <p className="small mute" style={{ marginTop: 8 }}>{p.sendBlockedReason}</p>}

      {open === 'send' && (
        <Sheet title={`Envía tu contacto a ${p.firstName}`} onClose={close}>
          {p.viewer.kind === 'member' ? <MineForm p={{ ...p, viewer: p.viewer }} onClose={close} msg={msg} /> : <LiteForm p={p} onClose={close} msg={msg} />}
        </Sheet>
      )}
      {open === 'save' && (
        <Sheet title={`Guardar la tarjeta de ${p.firstName}`} onClose={close}>
          {p.viewer.kind === 'member' ? (
            <SaveForm p={p} categories={p.viewer.categories} onClose={close} myName={p.viewer.name} />
          ) : (
            <div>
              <p className="mute">Para guardar su tarjeta entera, con categoría, nota y recordatorio, necesitas una cuenta Vayro gratuita. No hace falta funda.</p>
              <div className="stack" style={{ marginTop: 18 }}>
                <Link className="btn acc wide" href={p.viewer.kind === 'nouser-profile' ? '/onboarding' : `/login?next=${encodeURIComponent(`/@${p.handle}`)}`}>
                  {p.viewer.kind === 'nouser-profile' ? 'Termina de crear tu perfil' : 'Crear mi Vayro gratis'}
                </Link>
                <a className="btn sec wide" href={`/@${p.handle}/vcard`}>Solo guardar en los contactos del móvil</a>
              </div>
            </div>
          )}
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
