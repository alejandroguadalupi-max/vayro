'use client';

import { useState, useTransition } from 'react';
import { ChipInput } from '@/components/ChipInput';
import { Icon } from '@/components/Icon';
import { localDate, STATUS_LABEL, STATUSES } from '@/lib/contacts';
import { deleteContact, updateContact, type ContactEdit } from '../actions';

export function ContactForm({ id, initial, categories, timezone }: { id: string; initial: ContactEdit; categories: string[]; timezone: string }) {
  const [d, setD] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const set = <K extends keyof ContactEdit>(k: K, v: ContactEdit[K]) => setD((x) => ({ ...x, [k]: v }));

  const save = () =>
    start(async () => {
      const r = await updateContact(id, d);
      if (r.ok) {
        setSaved(d);
        setMsg({ ok: true, text: 'Guardado.' });
      } else setMsg({ ok: false, text: r.error ?? 'No se pudo guardar.' });
    });

  return (
    <div style={{ marginTop: 8 }}>
      <p className="sec-t">Estado</p>
      <div className="seg" role="group" aria-label="Estado">
        {STATUSES.map((s) => (
          <button key={s} type="button" className={d.status === s ? 'on' : ''} aria-pressed={d.status === s} onClick={() => set('status', s)}>{STATUS_LABEL[s]}</button>
        ))}
      </div>

      <div className="grid2" style={{ marginTop: 16, gap: 12 }}>
        <label className="f"><span>Nombre</span><input className="in" value={d.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="f"><span>Categoría</span>
          <select className="in" value={d.category} onChange={(e) => set('category', e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="f"><span>Cuándo os conocisteis</span><input className="in" type="date" value={d.met_on} onChange={(e) => set('met_on', e.target.value)} /></label>
        <label className="f"><span>Dónde</span><input className="in" value={d.place} maxLength={120} placeholder="Bar, evento, ciudad…" onChange={(e) => set('place', e.target.value)} /></label>
        <label className="f"><span>Evento</span><input className="in" value={d.event} maxLength={120} placeholder="Opcional" onChange={(e) => set('event', e.target.value)} /></label>
      </div>

      <label className="f" style={{ marginTop: 12 }}>
        <span>Nota privada</span>
        <textarea className="in" value={d.note} maxLength={4000} placeholder="¿De qué hablasteis? ¿Qué quedó pendiente?" onChange={(e) => set('note', e.target.value)} />
        <p className="hint">Solo la ves tú.</p>
      </label>

      <div style={{ marginTop: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 500, display: 'block', marginBottom: 8 }}>Etiquetas</span>
        <ChipInput id="tags" items={d.tags} onChange={(v) => set('tags', v)} placeholder="Añadir etiqueta" max={20} maxLen={30} />
      </div>

      <p className="sec-t">Recordatorio</p>
      <div className="card flat" style={{ padding: 14 }}>
        {d.reminder_on ? (
          <>
            <div className="grid2" style={{ gap: 10 }}>
              <label className="f"><span>Fecha</span><input className="in" type="date" value={d.reminder_on} onChange={(e) => set('reminder_on', e.target.value)} /></label>
              <label className="f"><span>Qué hacer</span><input className="in" value={d.reminder_text} maxLength={200} placeholder="Escribirle, enviar propuesta…" onChange={(e) => set('reminder_text', e.target.value)} /></label>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <label className="row small" style={{ gap: 10 }}>
                <span className="tg"><input type="checkbox" checked={d.reminder_done} onChange={(e) => set('reminder_done', e.target.checked)} aria-label="Hecho" /><i /></span>
                Hecho
              </label>
              <span style={{ flex: 1 }} />
              <button type="button" className="btn ghost sm" onClick={() => setD((x) => ({ ...x, reminder_on: '', reminder_text: '', reminder_done: false }))}>Quitar</button>
            </div>
          </>
        ) : (
          <div className="chips">
            {([['Mañana', 1], ['En 3 días', 3], ['En 1 semana', 7], ['En 1 mes', 30]] as const).map(([n, days]) => (
              <button key={n} type="button" className="chip" onClick={() => setD((x) => ({ ...x, reminder_on: localDate(timezone, days), reminder_text: x.reminder_text || `Seguimiento con ${x.name.split(' ')[0]}`, reminder_done: false }))}>{n}</button>
            ))}
          </div>
        )}
      </div>

      <div className="savebar">
        <div className="row between">
          {confirm ? (
            <form action={deleteContact} className="row">
              <input type="hidden" name="id" value={id} />
              <span className="small">¿Eliminar? Se borran la nota y el recordatorio. No se avisa a nadie.</span>
              <button type="submit" className="btn bad sm">Eliminar</button>
              <button type="button" className="btn ghost sm" onClick={() => setConfirm(false)}>Cancelar</button>
            </form>
          ) : (
            <div className="row">
              <button type="button" className="btn ghost" style={{ color: 'var(--bad)' }} onClick={() => setConfirm(true)}>Eliminar</button>
              <a className="btn sec" href={`/contactos/${id}/vcard`}><Icon name="card" />vCard</a>
            </div>
          )}
          <div className="row">
            <span role="status" className={msg && !msg.ok ? 'formerr' : msg?.ok && !dirty ? 'formok' : 'dirty'} style={{ margin: 0 }}>
              {msg && !msg.ok ? msg.text : !dirty && msg?.ok ? msg.text : dirty ? 'Sin guardar' : ''}
            </span>
            <button type="button" className="btn acc" disabled={!dirty || pending} onClick={save}>{pending ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
