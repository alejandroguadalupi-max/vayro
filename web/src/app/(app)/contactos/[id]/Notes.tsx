'use client';

import { useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { blockContact, deleteContact, saveNote } from '../actions';

/** Notas privadas: se guardan solas al salir del campo. */
export function Notes({ id, initial, name }: { id: string; initial: string; name: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState('');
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
    </section>
  );
}

/** Eliminar o bloquear, siempre con confirmación. A la otra persona no se le avisa de nada. */
export function Danger({ id, name }: { id: string; name: string }) {
  const [ask, setAsk] = useState<'delete' | 'block' | null>(null);
  if (!ask) {
    return (
      <div className="cdel">
        <button type="button" className="btn ghost sm" onClick={() => setAsk('delete')}><Icon name="trash" size={16} />Eliminar</button>
        <button type="button" className="btn ghost sm cbad" onClick={() => setAsk('block')}><Icon name="ban" size={16} />Bloquear</button>
      </div>
    );
  }
  return (
    <form action={ask === 'delete' ? deleteContact : blockContact} className="cdel ask">
      <input type="hidden" name="id" value={id} />
      <p className="small">
        {ask === 'delete'
          ? <>¿Eliminar a <b>{name}</b> de tu lista? Se borran tus notas. No se le avisa.</>
          : <>¿Bloquear a <b>{name}</b>? Desaparece de tu lista, se cierra vuestro chat y no podrá volver a enviarte su tarjeta. No se le avisa. Puedes desbloquear en Ajustes.</>}
      </p>
      <div className="row">
        <Submit className="btn bad sm" pendingText="…">{ask === 'delete' ? 'Eliminar' : 'Bloquear'}</Submit>
        <button type="button" className="btn ghost sm" onClick={() => setAsk(null)}>Cancelar</button>
      </div>
    </form>
  );
}
