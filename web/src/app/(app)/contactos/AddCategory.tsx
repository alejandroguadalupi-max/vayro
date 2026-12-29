'use client';

import { useActionState, useState } from 'react';
import { addCategory, type FormState } from './actions';
import { Submit } from '@/components/Submit';

export function AddCategory() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(async (p, fd) => {
    const r = await addCategory(p, fd);
    if (r.ok) setOpen(false);
    return r;
  }, {});
  if (!open) return <button type="button" className="chip" onClick={() => setOpen(true)}>+ Categoría</button>;
  return (
    <form action={action} className="row" style={{ flexWrap: 'nowrap' }}>
      <input className="in" name="name" maxLength={30} placeholder="Nueva categoría" aria-label="Nueva categoría" autoFocus style={{ minHeight: 36, width: 170 }} />
      <Submit className="btn sm" pendingText="…">Crear</Submit>
      <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancelar</button>
      {state.error && <span className="errmsg" role="alert">{state.error}</span>}
    </form>
  );
}
