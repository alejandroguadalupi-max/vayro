'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { TiltCard } from '@/components/TiltCard';
import {
  asPassStyle, isLight, PASS_BORDERS, PASS_FINISHES, PASS_FONTS, PASS_GRADS, PASS_LAYOUTS, PASS_PALETTES, PASS_PATTERNS, PASS_QRS, PASS_STICKERS,
  type PassStyle,
} from '@/lib/passstyle';
import { savePassStyle } from './actions';

const Contactless = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <path d="M8.5 8.5a5 5 0 010 7" />
    <path d="M12 6a8.5 8.5 0 010 12" />
    <path d="M15.5 3.5a12 12 0 010 17" />
  </svg>
);

// Posiciones fijas para la "lluvia" de pegatinas (iguales en servidor y navegador).
const RAIN = [[8, 30, 18, -12], [78, 14, 22, 14], [60, 44, 14, 8], [14, 62, 20, 18], [86, 70, 16, -20], [40, 86, 18, 6], [70, 92, 13, -8], [26, 8, 12, 24]];

type Props = { name: string; photo: string | null; tagline: string; handleUrl: string; qrSvg: string; initial: unknown; fallbackTheme: string; paused: boolean };

export function PassStudio({ name, photo, tagline, handleUrl, qrSvg, initial, fallbackTheme, paused }: Props) {
  const saved = useMemo(() => asPassStyle(initial, fallbackTheme), [initial, fallbackTheme]);
  const [st, setSt] = useState<PassStyle>(saved);
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [tab, setTab] = useState<'color' | 'fondo' | 'letra' | 'extras'>('color');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(st) !== JSON.stringify(saved);

  const set = (p: Partial<PassStyle>) => {
    setMsg(null);
    setSt((s) => ({ ...s, ...p }));
  };
  const save = () =>
    start(async () => {
      const r = await savePassStyle(st);
      setMsg(r.ok ? { ok: true, t: 'Guardada. Así la verá quien te escanee en persona.' } : { ok: false, t: r.error });
      if (r.ok) setOpen(false);
    });

  const light = isLight(st.bg);
  const vars = {
    ['--ca' as string]: st.a,
    ['--cb' as string]: st.b,
    ['--vbg' as string]: st.bg,
    ['--pfg' as string]: light ? '#17131A' : '#FFFFFF',
  } as CSSProperties;
  const data = { grad: st.grad, pattern: st.pattern, finish: st.finish, font: st.font, border: st.border, layout: st.layout, qr: st.qr, light: light ? '1' : '0' };

  const face = (
    <>
        <span className="ps-bg" aria-hidden />
        <span className="ps-edge" aria-hidden />
        <span className="vc-pat ps-pat" aria-hidden />
        {st.finish !== 'mate' && <span className="pass-shine" aria-hidden />}
        {st.sticker && !st.rain && <span className="ps-sticker" aria-hidden>{st.sticker}</span>}
        {st.sticker && st.rain && (
          <span className="ps-rain" aria-hidden>
            {RAIN.map(([x, y, s, r], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, fontSize: s * 1.6, transform: `rotate(${r}deg)` }}>{st.sticker}</i>)}
          </span>
        )}
        <header className="pass-top">
          <LogoMark size={16} />
          <span className="pass-nfc"><Contactless /></span>
        </header>
        <div className="ps-body">
          <div className="ps-id">
            <span className="ps-ring"><Avatar name={name} photoUrl={photo} size="lg" /></span>
            <div className="ps-txt">
              <h1 className="pass-name">{name}</h1>
              {(st.text || tagline) && <p className="pass-tl">{st.text || tagline}</p>}
            </div>
          </div>
          <div className="pass-qr ps-qr">
            <div className="qr" role="img" aria-label="Tu código QR" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          </div>
        </div>
        <footer className="pass-foot">
          <span>{handleUrl}</span>
          <span>Toca o escanea</span>
        </footer>
    </>
  );

  return (
    <>
      <div className="ps-tap" role="button" tabIndex={0} aria-label="Ver tu tarjeta en grande" onClick={() => setFull(true)} onKeyDown={(e) => { if (e.key === 'Enter') setFull(true); }}>
        <TiltCard className="pass big ps" label="Tu tarjeta" style={vars} data={data}>{face}</TiltCard>
      </div>
      {!open && <p className="ps-taphint">Toca la tarjeta para verla en grande</p>}
      {full && <FullCard onClose={() => setFull(false)}><TiltCard className="pass big ps" label="Tu tarjeta" style={vars} data={data}>{face}</TiltCard></FullCard>}

      {paused && <p className="notice warn" style={{ marginTop: 16 }}>Tu Vayro está en pausa: quien escanee esto solo verá un aviso. <Link href="/ajustes#pausa">Reactivar</Link></p>}
      {msg && <p className={`ps-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.t}</p>}

      {!open ? (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16, gap: 8 }}>
          <Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear la suya</Link>
          <button type="button" className="btn acc" onClick={() => setOpen(true)}><Icon name="sliders" />Personalizar</button>
        </div>
      ) : (
        <section className="studio" aria-label="Personalizar tu tarjeta">
          <div className="studio-tabs" role="tablist">
            {([['color', 'Color'], ['fondo', 'Fondo'], ['letra', 'Letra'], ['extras', 'Extras']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>

          {tab === 'color' && (
            <>
              <Field label="Paleta">
                <div className="pswatch">
                  {PASS_PALETTES.map((p) => (
                    <button key={p.id} type="button" className={st.palette === p.id ? 'on' : ''} onClick={() => set({ palette: p.id, a: p.a, b: p.b, bg: p.bg })} aria-label={p.label} title={p.label}>
                      <i style={{ background: `radial-gradient(circle at 30% 25%,${p.a},transparent 60%),radial-gradient(circle at 80% 80%,${p.b},transparent 60%),${p.bg}` }} />
                      <small>{p.label}</small>
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Tus propios colores">
                <div className="cpick">
                  <ColorIn label="Color 1" value={st.a} onChange={(a) => set({ palette: 'custom', a })} />
                  <ColorIn label="Color 2" value={st.b} onChange={(b) => set({ palette: 'custom', b })} />
                  <ColorIn label="Fondo" value={st.bg} onChange={(bg) => set({ palette: 'custom', bg })} />
                </div>
              </Field>
            </>
          )}

          {tab === 'fondo' && (
            <>
              <Field label="Degradado"><Opts list={PASS_GRADS} value={st.grad} onPick={(grad) => set({ grad })} /></Field>
              <Field label="Dibujo"><Opts list={PASS_PATTERNS} value={st.pattern} onPick={(pattern) => set({ pattern })} /></Field>
              <Field label="Acabado"><Opts list={PASS_FINISHES} value={st.finish} onPick={(finish) => set({ finish })} /></Field>
              <Field label="Borde"><Opts list={PASS_BORDERS} value={st.border} onPick={(border) => set({ border })} /></Field>
            </>
          )}

          {tab === 'letra' && (
            <>
              <Field label="Letra de tu nombre">
                <div className="fontpick">
                  {PASS_FONTS.map((f) => (
                    <button key={f.id} type="button" data-font={f.id} className={st.font === f.id ? 'on' : ''} onClick={() => set({ font: f.id })}>
                      <b>{name.split(' ')[0] || 'Vayro'}</b><small>{f.label}</small>
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Tu frase (opcional)">
                <input className="studio-in" value={st.text} maxLength={40} onChange={(e) => set({ text: e.target.value })} placeholder={tagline || 'Ej.: Pídeme una canción 🎶'} />
                <small className="studio-hint">{40 - st.text.length} caracteres. Si la dejas vacía sale tu frase del perfil.</small>
              </Field>
              <Field label="Distribución"><Opts list={PASS_LAYOUTS} value={st.layout} onPick={(layout) => set({ layout })} /></Field>
            </>
          )}

          {tab === 'extras' && (
            <>
              <Field label="Pegatina">
                <div className="opts stk">
                  {PASS_STICKERS.map((s) => (
                    <button key={s || 'none'} type="button" className={st.sticker === s ? 'on' : ''} onClick={() => set({ sticker: s })} aria-label={s || 'Sin pegatina'}>{s || '∅'}</button>
                  ))}
                </div>
              </Field>
              {st.sticker && (
                <Field label="Cuántas">
                  <div className="opts">
                    <button type="button" className={!st.rain ? 'on' : ''} onClick={() => set({ rain: false })}>Una grande</button>
                    <button type="button" className={st.rain ? 'on' : ''} onClick={() => set({ rain: true })}>Lluvia</button>
                  </div>
                </Field>
              )}
              <Field label="Código QR"><Opts list={PASS_QRS} value={st.qr} onPick={(qr) => set({ qr })} /></Field>
            </>
          )}

          <div className="studio-bar">
            <button type="button" className="btn ghost" onClick={() => { setSt(saved); setOpen(false); setMsg(null); }} disabled={pending}>Cancelar</button>
            <button type="button" className="btn ghost" onClick={() => set(asPassStyle({}, fallbackTheme))} disabled={pending}>Restablecer</button>
            <button type="button" className="btn acc" onClick={save} disabled={pending || !dirty}>{pending ? 'Guardando…' : 'Guardar'}</button>
          </div>
          <p className="studio-hint">Solo cambia esta tarjeta (la del QR). Tu tarjeta pública se personaliza en Perfil.</p>
        </section>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="studio-f">
      <span className="studio-l">{label}</span>
      {children}
    </div>
  );
}

function Opts<T extends string>({ list, value, onPick }: { list: readonly { id: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="opts">
      {list.map((o) => <button key={o.id} type="button" className={value === o.id ? 'on' : ''} onClick={() => onPick(o.id)}>{o.label}</button>)}
    </div>
  );
}

function ColorIn({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="cin">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span>{label}</span>
    </label>
  );
}

/** La tarjeta sola, a pantalla completa, para enseñarla o que la escaneen. Toca para cerrar. */
function FullCard({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Que no se apague la pantalla mientras la enseñas.
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    return () => {
      document.removeEventListener('keydown', k);
      document.body.style.overflow = prev;
      lock?.release().catch(() => {});
    };
  }, [onClose]);
  return createPortal(
    <div className="ps-full" role="dialog" aria-modal="true" aria-label="Tu tarjeta" onClick={onClose}>
      <div className="ps-full-card">{children}</div>
      <button type="button" className="ps-full-x" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button>
    </div>,
    document.body,
  );
}
