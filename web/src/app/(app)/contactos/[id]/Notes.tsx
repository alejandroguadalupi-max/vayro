'use client';

import { useState, useTransition } from 'react';
import { deleteContact, saveNote } from '../actions';

/** Notas privadas: se guardan solas al salir del campo. */
export function Notes({ id, initial, name }: { id: string; initial: string; name: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const save = () => {
    if (note === saved) return;
    start(async () => {
      const r = await saveNote(id, note);
      if (r.ok) {
        setSaved(note);
        setMsg('Guardado');
      } else setMsg(r.error ?? 'No se pudo guardar.');
    });
  };
  return (
    <section className="cnotes">
      <label className="f">
        <span>Notas</span>
        <textarea
          className="in"
          value={note}
          maxLength={4000}
          placeholder={`Lo que no quieres olvidar de ${name}`}
          onChange={(e) => { setNote(e.target.value); setMsg(''); }}
          onBlur={save}
        />
      </label>
      <div className="row between" style={{ marginTop: 8 }}>
        <span className="small mute" role="status">{pending ? 'Guardando…' : note !== saved ? 'Sin guardar' : msg || 'Solo las ves tú'}</span>
        {note !== saved && <button type="button" className="btn acc sm" onClick={save} disabled={pending}>Guardar</button>}
      </div>
      <div className="cdel">
        {confirm ? (
          <form action={deleteContact} className="row">
            <input type="hidden" name="id" value={id} />
            <span className="small">¿Quitar a {name} de tu lista? No se le avisa.</span>
            <button type="submit" className="btn bad sm">Quitar</button>
            <button type="button" className="btn ghost sm" onClick={() => setConfirm(false)}>Cancelar</button>
          </form>
        ) : (
          <button type="button" className="btn ghost sm" style={{ color: 'var(--bad)' }} onClick={() => setConfirm(true)}>Quitar de mi lista</button>
        )}
      </div>
    </section>
  );
}
