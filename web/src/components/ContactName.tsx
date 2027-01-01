'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { renameContact } from '@/app/(app)/contactos/actions';
import { Icon } from './Icon';

/**
 * El nombre con el que guardas a alguien. Se edita en el sitio: toca el lápiz, escribe y listo.
 * Con `ask` aparece ya abierto (justo después de guardarla), con una pregunta encima.
 */
export function ContactName({ id, initial, ask, as: Tag = 'h1', badge }: { id: string; initial: string; ask?: boolean; as?: 'h1' | 'b'; badge?: ReactNode }) {
  const [name, setName] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(!!ask);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const save = () => {
    const v = draft.trim();
    if (!v) return setErr('Ponle algún nombre.');
    if (v === name) {
      setEditing(false);
      return;
    }
    setErr('');
    const prev = name;
    setName(v); // al instante: si falla, se deshace
    setEditing(false);
    start(async () => {
      const r = await renameContact(id, v);
      if (r.error) {
        setName(prev);
        setDraft(v);
        setEditing(true);
        setErr(r.error);
      } else setDone(true);
    });
  };

  if (!editing) {
    return (
      <div className="cname">
        <Tag className="cname-t">{name}</Tag>
        {badge}
        <button type="button" className="icobtn cname-ed" onClick={() => { setDraft(name); setEditing(true); setDone(false); }} aria-label="Cambiar el nombre">
          <Icon name="edit" size={17} />
        </button>
        {done && !pending && <span className="cname-ok" role="status"><Icon name="check" size={14} /> Guardado</span>}
      </div>
    );
  }
  return (
    <form
      className="cname-f"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {ask && <span className="cname-ask">¿Con qué nombre guardas a esta persona?</span>}
      <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
        <input
          className="in"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={80}
          autoFocus
          aria-label="Nombre"
          placeholder="Laura la del baile"
          onKeyDown={(e) => e.key === 'Escape' && !ask && setEditing(false)}
        />
        <button type="submit" className="btn acc" disabled={pending}>Guardar</button>
      </div>
      {ask && <p className="small mute" style={{ marginTop: 6 }}>Ponle el nombre que quieras: solo lo ves tú.</p>}
      {err && <p className="formerr" role="alert">{err}</p>}
    </form>
  );
}
