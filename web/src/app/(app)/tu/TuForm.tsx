'use client';

import { useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { squareJpeg } from '@/lib/image';
import { createClient } from '@/lib/supabase/client';
import { saveBasics } from './actions';

/** Tu perfil en Salir: lo que ve la gente cuando vas con tu nombre. */
export function TuForm({ id, initial }: { id: string; initial: { name: string; ig: string; photo: string | null } }) {
  const [name, setName] = useState(initial.name);
  const [ig, setIg] = useState(initial.ig);
  const [photo, setPhoto] = useState(initial.photo);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [up, setUp] = useState(false);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const dirty = name !== initial.name || ig !== initial.ig || photo !== initial.photo;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setMsg({ ok: false, t: 'Ese archivo no es una imagen.' });
    setUp(true);
    setMsg(null);
    try {
      const blob = await squareJpeg(f);
      const sb = createClient();
      const path = `${id}/${Date.now()}.jpg`;
      const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error('No se pudo subir la foto.');
      setPhoto(sb.storage.from('avatars').getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : 'No se pudo subir la foto.' });
    } finally {
      setUp(false);
    }
  };

  const save = () => start(async () => {
    const r = await saveBasics({ name, ig, photo });
    setMsg(r.ok ? { ok: true, t: 'Guardado.' } : { ok: false, t: r.error });
  });

  return (
    <div className="tu">
      <button type="button" className={`tu-ph${photo ? '' : ' none'}`} onClick={() => file.current?.click()} aria-label="Cambiar foto" disabled={up}>
        {photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={photo} alt="Tu foto" />
          : <Avatar name={name || '?'} photoUrl={null} size="lg" />}
        <span className="tu-ph-b"><Icon name="camera" size={16} /></span>
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      {!photo && <p className="tu-warn">Sin foto, en Salir apareces en privado: nadie sabrá que eres tú.</p>}

      <label className="tu-f">
        <span>Nombre</span>
        <input className="in" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      </label>
      <label className="tu-f">
        <span>Instagram</span>
        <span className="tu-ig"><i>@</i><input className="in" value={ig} maxLength={60} onChange={(e) => setIg(e.target.value)} placeholder="tu_usuario" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></span>
        <small>Así saben quién eres de verdad. Solo lo ve quien puede ver tu nombre.</small>
      </label>

      {msg && <p className={msg.ok ? 'tu-ok' : 'plerr'} role="status">{msg.t}</p>}
      <button type="button" className="btn acc wide" onClick={save} disabled={!dirty || pending || up}>{up ? 'Subiendo foto…' : pending ? 'Guardando…' : 'Guardar'}</button>
    </div>
  );
}
