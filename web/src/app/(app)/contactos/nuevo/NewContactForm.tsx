'use client';

import { useActionState } from 'react';
import { Submit } from '@/components/Submit';
import { createContact, type FormState } from '../actions';

type Initial = { name: string; phone: string; email: string; link: string };

export function NewContactForm({ categories, initial }: { categories: string[]; initial: Initial }) {
  const [state, action] = useActionState<FormState, FormData>(createContact, {});
  return (
    <form action={action} className="stack" style={{ marginTop: 20 }}>
      <label className="f"><span>Nombre</span><input className="in" name="name" maxLength={80} required defaultValue={initial.name} autoComplete="off" /></label>
      <label className="f"><span>Teléfono (opcional)</span><input className="in" name="phone" type="tel" maxLength={24} placeholder="+34 …" defaultValue={initial.phone} /></label>
      <label className="f"><span>Email (opcional)</span><input className="in" name="email" type="email" maxLength={120} defaultValue={initial.email} /></label>
      <label className="f">
        <span>Enlace o usuario (opcional)</span>
        <input className="in" name="link" maxLength={300} autoCapitalize="none" defaultValue={initial.link} placeholder="instagram.com/usuario, linkedin.com/in/…, @usuario" />
        <p className="hint">Reconocemos Instagram, LinkedIn, tarjetas Vayro y webs.</p>
      </label>
      <label className="f"><span>¿De qué lo conoces?</span><select className="in" name="category">{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="f"><span>Dónde</span><input className="in" name="place" maxLength={120} /></label>
      <label className="f"><span>Evento</span><input className="in" name="event" maxLength={120} /></label>
      <label className="f"><span>Nota</span><textarea className="in" name="note" maxLength={4000} /></label>
      {state.error && <p className="formerr" role="alert">{state.error}</p>}
      <Submit className="btn acc wide">Guardar</Submit>
    </form>
  );
}
