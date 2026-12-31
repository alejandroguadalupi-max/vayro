'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import { Avatar } from '@/components/Avatar';
import { ChipInput } from '@/components/ChipInput';
import { Icon } from '@/components/Icon';
import { ProfileView } from '@/components/ProfileView';
import { createClient } from '@/lib/supabase/client';
import { NIGHT_HIDDEN, NIGHT_ONLY, SOCIAL_NETWORKS, taglineFor, toPublic, VIEW_LABEL, VIEWS, VIS_KEY, type BlockKey, type ProfileRow, type View } from '@/lib/profile';
import { COVER_COLORS, PHRASES, SEEKING_OPTIONS } from '@/lib/phrases';
import type { ProfileEdit } from '@/lib/validation';
import { asStyle, CARD_FONTS, CARD_PATTERNS, CARD_STICKERS, CARD_THEMES, type CardStyle } from '@/lib/cardstyle';
import { saveProfile } from './actions';

function pickEditable(p: ProfileRow): ProfileEdit {
  return {
    display_name: p.display_name,
    tagline: p.tagline,
    taglines: { night: taglineFor(p, 'night'), business: taglineFor(p, 'business') },
    game: (p.game ?? []).map((g) => ({ a: g.a, b: g.b, pick: g.pick ?? null })),
    city: p.city,
    cover_color: p.cover_color,
    photo_url: p.photo_url,
    social: { instagram: '', tiktok: '', spotify: '', youtube: '', x: '', ...p.social },
    about: p.about,
    interests: p.interests ?? [],
    icebreakers: p.icebreakers ?? [],
    seeking: p.seeking,
    pro: { company: '', role: '', what: '', services: [], web: '', linkedin: '', email: '', ...p.pro },
    projects: (p.projects ?? []).map((x) => ({ title: x.title, description: x.description ?? '', url: x.url ?? '' })),
    offers: p.offers ?? [],
    seeks: p.seeks ?? [],
    contact: { email: '', whatsapp: '', phone: '', ...p.contact },
    visibility: p.visibility,
    card_style: asStyle(p.card_style),
  };
}

/** Redimensiona a un cuadrado de 512 px en JPEG antes de subir (menos peso, sin EXIF). */
async function squareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error('No se pudo leer la imagen.'));
      i.src = url;
    });
    const s = 512;
    const k = Math.min(img.width, img.height);
    const c = document.createElement('canvas');
    c.width = c.height = s;
    c.getContext('2d')!.drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, s, s);
    return await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="f">
      <span>{label}</span>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </label>
  );
}

const FONT_VAR: Record<string, string> = { moderna: 'var(--ft)', elegante: 'var(--f-serif)', redonda: 'var(--f-round)', maquina: 'var(--f-mono)', mano: 'var(--f-hand)' };

/** Tema, fondo, letra y pegatina: para que cada tarjeta sea única. */
function StylePicker({ value, onChange }: { value: CardStyle; onChange: (v: CardStyle) => void }) {
  const up = (k: keyof CardStyle, v: string) => onChange({ ...value, [k]: v } as CardStyle);
  return (
    <div className="stylepick">
      <div>
        <span>Tema</span>
        <div className="themes">
          {CARD_THEMES.map((t) => (
            <button key={t.id} type="button" className={value.theme === t.id ? 'on' : ''} onClick={() => up('theme', t.id)} aria-pressed={value.theme === t.id}>
              <i style={{ background: `radial-gradient(80% 120% at 20% 0%,${t.a},transparent 65%),radial-gradient(80% 120% at 100% 0%,${t.b},transparent 65%),${t.bg}` }} />
              <b>{t.label}</b>
            </button>
          ))}
        </div>
      </div>
      <div>
        <span>Fondo</span>
        <div className="opts">
          {CARD_PATTERNS.map((p) => (
            <button key={p.id} type="button" className={value.pattern === p.id ? 'on' : ''} onClick={() => up('pattern', p.id)} aria-pressed={value.pattern === p.id}>{p.label}</button>
          ))}
        </div>
      </div>
      <div>
        <span>Letra de tu nombre</span>
        <div className="opts">
          {CARD_FONTS.map((f) => (
            <button key={f.id} type="button" className={value.font === f.id ? 'on' : ''} style={{ fontFamily: FONT_VAR[f.id] }} onClick={() => up('font', f.id)} aria-pressed={value.font === f.id}>{f.label}</button>
          ))}
        </div>
      </div>
      <div>
        <span>Pegatina</span>
        <div className="opts stk">
          {CARD_STICKERS.map((e) => (
            <button key={e || 'none'} type="button" className={value.sticker === e ? 'on' : ''} onClick={() => up('sticker', e)} aria-pressed={value.sticker === e} aria-label={e ? `Pegatina ${e}` : 'Sin pegatina'}>{e || '∅'}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

// De momento solo Night (ver NIGHT_ONLY).
const SHOWN: readonly View[] = NIGHT_ONLY ? ['night'] : VIEWS;

export function ProfileEditor({ profile, initialView }: { profile: ProfileRow; initialView: View }) {
  const [saved, setSaved] = useState(() => pickEditable(profile));
  const [d, setD] = useState(saved);
  const [pv, setPv] = useState<View>(NIGHT_ONLY ? 'night' : initialView);
  const [open, setOpen] = useState<Set<string>>(new Set(['header']));
  const [icecat, setIcecat] = useState('Preguntas');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();

  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const pub = useMemo(() => toPublic({ ...profile, ...d } as ProfileRow, pv), [profile, d, pv]);
  const set = <K extends keyof ProfileEdit>(k: K, v: ProfileEdit[K]) => setD((x) => ({ ...x, [k]: v }));
  const setIn = <K extends 'social' | 'pro' | 'contact'>(k: K, f: string, v: unknown) => setD((x) => ({ ...x, [k]: { ...x[k], [f]: v } }));
  const setVis = (view: View, b: BlockKey, on: boolean) => {
    const m = VIS_KEY[view];
    setD((x) => ({ ...x, visibility: { ...x.visibility, [m]: { ...x.visibility[m], [b]: on } } }));
  };
  const isVis = (view: View, b: BlockKey) => d.visibility[VIS_KEY[view]][b] && !(view === 'night' && NIGHT_HIDDEN.includes(b));

  const save = () =>
    start(async () => {
      const r = await saveProfile(d);
      if (r.ok) {
        setSaved(d);
        setStatus({ kind: 'ok', text: 'Guardado. Tu perfil público ya está actualizado.' });
      } else setStatus({ kind: 'err', text: r.error });
    });

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setStatus({ kind: 'err', text: 'Ese archivo no es una imagen.' });
    if (file.size > 15 * 1024 * 1024) return setStatus({ kind: 'err', text: 'La imagen pesa más de 15 MB.' });
    setUploading(true);
    try {
      const blob = await squareJpeg(file);
      const supabase = createClient();
      const path = `${profile.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error('No se pudo subir la foto.');
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      set('photo_url', url);
      setStatus({ kind: 'ok', text: 'Foto lista. Pulsa Guardar para publicarla.' });
    } catch (e) {
      setStatus({ kind: 'err', text: e instanceof Error ? e.message : 'No se pudo subir la foto.' });
    } finally {
      setUploading(false);
    }
  }

  const Section = ({ k, title, children }: { k: BlockKey | 'header'; title: string; children: ReactNode }) => (
    <details
      className="ed"
      open={open.has(k)}
      onToggle={(e) => {
        const isOpen = (e.currentTarget as HTMLDetailsElement).open;
        setOpen((s) => {
          const n = new Set(s);
          if (isOpen) n.add(k);
          else n.delete(k);
          return n;
        });
      }}
    >
      <summary>
        {title}
        <span className="vis">
          {k === 'header' ? (
            <span className="vmini on">Siempre</span>
          ) : (
            <>
              <span className={`vmini night ${isVis('night', k) ? 'on' : ''}`}>N</span>
            </>
          )}
        </span>
      </summary>
      <div className="body">
        {k !== 'header' && (
          <div className="vrow">
            {SHOWN.filter((m) => !(m === 'night' && NIGHT_HIDDEN.includes(k))).map((m) => (
              <label key={m}>
                <span className="tg">
                  <input type="checkbox" checked={isVis(m, k)} onChange={(e) => setVis(m, k, e.target.checked)} aria-label={NIGHT_ONLY ? 'Visible' : `Visible en ${VIEW_LABEL[m]}`} />
                  <i />
                </span>
                {NIGHT_ONLY ? 'Visible' : `Visible en ${VIEW_LABEL[m]}`}
              </label>
            ))}
          </div>
        )}
        {children}
      </div>
    </details>
  );

  const lib = PHRASES[icecat] ?? [];

  return (
    <div className="wrap page">
      <div className="ph">
        <div>
          <h1>Tu perfil</h1>
          <p>Edita cada bloque y decide en qué modo aparece.</p>
        </div>
      </div>

      <div className="editor">
        <div>
          {Section({
            k: 'header',
            title: 'Tu tarjeta: foto, nombre y estilo',
            children: (
              <>
                <div className="uploader">
                  <Avatar name={d.display_name} photoUrl={d.photo_url} size="md" />
                  <label className="btn sec sm" aria-busy={uploading}>
                    {uploading ? 'Subiendo…' : d.photo_url ? 'Cambiar foto' : 'Subir foto'}
                    <input type="file" accept="image/*" disabled={uploading} onChange={(e) => onPhoto(e.target.files?.[0])} />
                  </label>
                  {d.photo_url && <button type="button" className="btn ghost sm" onClick={() => set('photo_url', null)}>Quitar</button>}
                </div>
                <Field label="Nombre">
                  <input className="in" value={d.display_name} maxLength={60} onChange={(e) => set('display_name', e.target.value)} autoComplete="name" />
                </Field>
                <div className="duo">
                  <Field label="Frase en Night" hint="Lo primero que lee al tocar tu funda de noche.">
                    <input className="in" value={d.taglines.night} maxLength={100} placeholder="Bailo fatal pero con convicción." onChange={(e) => set('taglines', { ...d.taglines, night: e.target.value })} />
                  </Field>
                </div>
                <Field label="Ciudad (opcional)">
                  <input className="in" value={d.city} maxLength={60} onChange={(e) => set('city', e.target.value)} />
                </Field>
                {NIGHT_ONLY ? <StylePicker value={asStyle(d.card_style)} onChange={(v) => set('card_style', v)} /> : (
                <div>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>Color de portada</span>
                  <div className="swatches" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
                    {COVER_COLORS.map((c) => (
                      <button key={c} type="button" className={`sw ${d.cover_color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set('cover_color', c)} aria-label={`Color ${c}`} aria-pressed={d.cover_color === c} />
                    ))}
                  </div>
                </div>
                )}
              </>
            ),
          })}

          {Section({
            k: 'contact',
            title: 'Teléfono y contacto',
            children: (
              <>
                <p className="notice">Activa «Visible» y tu número entra en el botón <b>Guardar contacto</b>: quien toque tu funda lo guarda en su agenda con un toque, junto a tu foto y tus redes.</p>
                <Field label="Teléfono"><input className="in" type="tel" value={d.contact.phone} maxLength={24} placeholder="+34 600 000 000" autoComplete="tel" onChange={(e) => setIn('contact', 'phone', e.target.value)} /></Field>
                <Field label="WhatsApp (si es otro número)"><input className="in" type="tel" value={d.contact.whatsapp} maxLength={24} placeholder="+34 …" onChange={(e) => setIn('contact', 'whatsapp', e.target.value)} /></Field>
                <Field label="Email"><input className="in" type="email" value={d.contact.email} maxLength={120} onChange={(e) => setIn('contact', 'email', e.target.value)} /></Field>
              </>
            ),
          })}
          {Section({
            k: 'social',
            title: 'Redes sociales',
            children: SOCIAL_NETWORKS.map((n) => (
              <Field key={n.key} label={n.label}>
                <div className="pre">
                  <b>@</b>
                  <input className="in" value={d.social[n.key] ?? ''} maxLength={40} autoCapitalize="none" onChange={(e) => setIn('social', n.key, e.target.value.replace(/^@/, ''))} />
                </div>
              </Field>
            )),
          })}

          {Section({
            k: 'about',
            title: 'Sobre mí',
            children: (
              <>
                <Field label="Descripción">
                  <textarea className="in" value={d.about} maxLength={400} onChange={(e) => set('about', e.target.value)} placeholder="Dos o tres frases bastan." />
                </Field>
                <div>
                  <span style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 8 }}>Intereses</span>
                  <ChipInput id="interests" items={d.interests} onChange={(v) => set('interests', v)} placeholder="Añadir interés" max={12} maxLen={40} />
                </div>
              </>
            ),
          })}

          {Section({
            k: 'ice',
            title: 'Rompehielos',
            children: (
              <>
                <div className="list">
                  {d.icebreakers.length === 0 && <div className="li" style={{ cursor: 'default' }}><span className="mute">Elige hasta 3 frases de la biblioteca o escribe las tuyas.</span></div>}
                  {d.icebreakers.map((t, i) => (
                    <div className="li" key={t} style={{ cursor: 'default' }}>
                      <span className="t"><b style={{ fontWeight: 500 }}>{t}</b></span>
                      <button type="button" className="icobtn" aria-label="Quitar" onClick={() => set('icebreakers', d.icebreakers.filter((_, j) => j !== i))}><Icon name="close" /></button>
                    </div>
                  ))}
                </div>
                <div className="scroll">
                  <div className="chips">
                    {Object.keys(PHRASES).map((c) => (
                      <button key={c} type="button" className={`chip ${icecat === c ? 'on' : ''}`} onClick={() => setIcecat(c)}>{c}</button>
                    ))}
                  </div>
                </div>
                <div className="list">
                  {lib.map((t) => {
                    const has = d.icebreakers.includes(t);
                    const full = d.icebreakers.length >= 3;
                    return (
                      <button key={t} type="button" className="li" disabled={has || full} style={has || full ? { opacity: 0.45 } : undefined} onClick={() => set('icebreakers', [...d.icebreakers, t])}>
                        <span className="t"><b style={{ fontWeight: 500 }}>{t}</b></span>
                        <Icon name="plus" />
                      </button>
                    );
                  })}
                </div>
                <ChipInput id="ice-own" items={[]} onChange={(v) => v[0] && d.icebreakers.length < 3 && set('icebreakers', [...d.icebreakers, v[0]])} placeholder="Escribe tu propia frase" max={1} maxLen={140} />
              </>
            ),
          })}

          {Section({
            k: 'seeking',
            title: 'Qué busco (opcional, 18+)',
            children: (
              <Field label="Por aquí para…" hint="Desactivado por defecto. Vayro no es una app de citas: esto solo da pistas para empezar a hablar.">
                <select className="in" value={d.seeking} onChange={(e) => set('seeking', e.target.value)}>
                  {SEEKING_OPTIONS.map((o) => <option key={o} value={o}>{o || 'Prefiero no decirlo'}</option>)}
                </select>
              </Field>
            ),
          })}

          {Section({
            k: 'pro',
            title: 'Profesional',
            children: (
              <>
                <Field label="Empresa"><input className="in" value={d.pro.company} maxLength={100} onChange={(e) => setIn('pro', 'company', e.target.value)} /></Field>
                <Field label="Cargo o profesión"><input className="in" value={d.pro.role} maxLength={100} onChange={(e) => setIn('pro', 'role', e.target.value)} /></Field>
                <Field label="Qué haces"><textarea className="in" value={d.pro.what} maxLength={240} onChange={(e) => setIn('pro', 'what', e.target.value)} /></Field>
                <div>
                  <span style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 8 }}>Servicios</span>
                  <ChipInput id="services" items={d.pro.services} onChange={(v) => setIn('pro', 'services', v)} placeholder="Añadir servicio" max={12} maxLen={40} />
                </div>
                <Field label="Web"><div className="pre"><b>https://</b><input className="in" value={d.pro.web} maxLength={200} autoCapitalize="none" onChange={(e) => setIn('pro', 'web', e.target.value)} /></div></Field>
                <Field label="LinkedIn"><div className="pre"><b>in/</b><input className="in" value={d.pro.linkedin} maxLength={40} autoCapitalize="none" onChange={(e) => setIn('pro', 'linkedin', e.target.value)} /></div></Field>
                <Field label="Email profesional"><input className="in" type="email" value={d.pro.email} maxLength={120} onChange={(e) => setIn('pro', 'email', e.target.value)} /></Field>
              </>
            ),
          })}

          {Section({
            k: 'projects',
            title: 'Proyectos',
            children: (
              <>
                {d.projects.map((p, i) => {
                  const upd = (f: 'title' | 'description' | 'url', v: string) => set('projects', d.projects.map((x, j) => (j === i ? { ...x, [f]: v } : x)));
                  return (
                    <div key={i} className="card flat" style={{ padding: 14, display: 'grid', gap: 10 }}>
                      <Field label="Título"><input className="in" value={p.title} maxLength={80} onChange={(e) => upd('title', e.target.value)} /></Field>
                      <Field label="Descripción corta"><input className="in" value={p.description} maxLength={160} onChange={(e) => upd('description', e.target.value)} /></Field>
                      <Field label="Enlace"><div className="pre"><b>https://</b><input className="in" value={p.url} maxLength={200} autoCapitalize="none" onChange={(e) => upd('url', e.target.value)} /></div></Field>
                      <button type="button" className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => set('projects', d.projects.filter((_, j) => j !== i))}>Quitar proyecto</button>
                    </div>
                  );
                })}
                {d.projects.length < 4 ? (
                  <button type="button" className="btn sec sm" style={{ justifySelf: 'start' }} onClick={() => set('projects', [...d.projects, { title: '', description: '', url: '' }])}><Icon name="plus" />Añadir proyecto</button>
                ) : <p className="hint">Máximo 4 proyectos.</p>}
              </>
            ),
          })}

          {Section({
            k: 'opps',
            title: 'Oportunidades',
            children: (
              <>
                <div><span style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 8 }}>Ofrezco</span><ChipInput id="offers" items={d.offers} onChange={(v) => set('offers', v)} placeholder="Ej.: Diseño de producto" max={12} /></div>
                <div><span style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 8 }}>Busco</span><ChipInput id="seeks" items={d.seeks} onChange={(v) => set('seeks', v)} placeholder="Ej.: Clientes, socios, inversión" max={12} /></div>
              </>
            ),
          })}

        </div>

        <div className="pv">
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="seg" role="group" aria-label="Vista previa">
              {SHOWN.map((v) => (
                <button key={v} type="button" className={v === pv ? 'on' : ''} onClick={() => setPv(v)} aria-pressed={v === pv}>{VIEW_LABEL[v]}</button>
              ))}
            </div>
            <Link className="btn ghost sm" href={`/@${profile.handle}`}>Abrir <Icon name="chev" /></Link>
          </div>
          <div className="phone">
            <div className="scr">
              <div className={`ppwrap ${pv === 'night' ? 'night' : ''}`}>
                <ProfileView pub={pub} preview />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="savebar">
        <div className="wrap row between" style={{ padding: 0 }}>
          <span role="status" className={status?.kind === 'err' ? 'formerr' : status?.kind === 'ok' && !dirty ? 'formok' : 'dirty'} style={{ margin: 0 }}>
            {status && (status.kind === 'err' || !dirty) ? status.text : dirty ? 'Tienes cambios sin guardar.' : 'Todo guardado.'}
          </span>
          <div className="row">
            {dirty && <button type="button" className="btn ghost" onClick={() => { setD(saved); setStatus(null); }}>Descartar</button>}
            <button type="button" className="btn acc" disabled={!dirty || pending || uploading} onClick={save}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
