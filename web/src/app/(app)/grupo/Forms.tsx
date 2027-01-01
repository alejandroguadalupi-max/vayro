'use client';

import { type ReactNode, useActionState, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Confirm } from '@/components/Confirm';
import { Sheet } from '@/components/Sheet';
import { squareJpeg } from '@/lib/image';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { Submit } from '@/components/Submit';
import { createLeague, joinLeague, leaveLeague, updateGroup, type LeagueState } from './actions';

/** Crear un grupo o unirse con el código de un amigo. */
export function LeagueForms({ code, open: startOpen }: { code?: string; open?: boolean }) {
  const [mode, setMode] = useState<'join' | 'create' | null>(code ? 'join' : startOpen ? 'create' : null);
  const [cs, create] = useActionState<LeagueState, FormData>(createLeague, {});
  const [js, join] = useActionState<LeagueState, FormData>(joinLeague, {});
  return (
    <div className="lgforms">
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={`btn ${mode === 'create' ? 'acc' : 'sec'}`} onClick={() => setMode('create')}><Icon name="plus" />Crear un grupo</button>
        <button type="button" className={`btn ${mode === 'join' ? 'acc' : 'sec'}`} onClick={() => setMode('join')}>Unirme con un código</button>
      </div>
      {mode === 'create' && (
        <form action={create} className="lgform">
          <input className="in" name="name" maxLength={40} placeholder="Los del jueves" aria-label="Nombre del grupo" required autoFocus />
          <Submit className="btn acc" pendingText="Creando…">Crear</Submit>
          {cs.error && <p className="formerr" role="alert">{cs.error}</p>}
        </form>
      )}
      {mode === 'join' && (
        <form action={join} className="lgform">
          <input className="in lgcode" name="code" defaultValue={code} maxLength={6} placeholder="ABC234" aria-label="Código del grupo" autoCapitalize="characters" autoComplete="off" required autoFocus={!code} />
          <Submit className="btn acc" pendingText="Entrando…">Entrar</Submit>
          {js.error && <p className="formerr" role="alert">{js.error}</p>}
        </form>
      )}
    </div>
  );
}

/** Invitar: compartir el enlace (o copiar el código). */
export function ShareLeague({ name, code, url }: { name: string; code: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = `Únete a «${name}» en Vayro y decidimos juntos dónde salimos. Código: ${code}`;
    try {
      if (navigator.share) return await navigator.share({ title: 'Vayro', text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <button type="button" className="gh-inv" onClick={share} aria-label={`Invitar al grupo (código ${code})`}>
      {copied ? <><Icon name="check" size={15} />Copiado</> : <><Icon name="plus" size={15} />Invitar</>}
    </button>
  );
}

/** Salir del grupo, con confirmación. */
export function LeaveGroup({ id, name }: { id: string; name: string }) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="lgleave">
      <button type="button" className="btn ghost sm" disabled={pending} onClick={() => setAsk(true)}>{pending ? 'Saliendo…' : 'Salir de este grupo'}</button>
      {ask && (
        <Confirm
          title={`¿Salir de «${name}»?`}
          text="Dejarás de ver quién sale, el chat y las fotos del grupo. Para volver necesitarás el código."
          action="Salir del grupo"
          onOk={() => start(async () => {
            const fd = new FormData();
            fd.set('id', id);
            await leaveLeague(fd);
          })}
          onClose={() => setAsk(false)}
        />
      )}
    </div>
  );
}

/** Cabecera del grupo: foto, nombre y miembros. Tocándola se edita el nombre y la foto. */
export function GroupHead({ id, me, name, photo, members, faces, children }: {
  id: string; me: string; name: string; photo: string | null; members: number; faces: { id: string; name: string; photo: string | null }[]; children?: ReactNode;
}) {
  const [edit, setEdit] = useState(false);
  return (
    <header className="gh">
      <button type="button" className="gh-id" onClick={() => setEdit(true)} aria-label="Editar nombre y foto del grupo">
        <span className="gh-ph">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" /> : <Avatar name={name} photoUrl={null} size="lg" />}
          <i><Icon name="edit" size={11} /></i>
        </span>
        <span className="gh-t">
          <b>{name}</b>
          <small>
            <span className="gh-faces" aria-hidden>{faces.slice(0, 4).map((f) => <Avatar key={f.id} name={f.name} photoUrl={f.photo} />)}</span>
            {members} {members === 1 ? 'miembro' : 'miembros'}
          </small>
        </span>
      </button>
      {children}
      {edit && <EditGroup id={id} me={me} name={name} photo={photo} onClose={() => setEdit(false)} />}
    </header>
  );
}

function EditGroup({ id, me, name: start, photo: startPhoto, onClose }: { id: string; me: string; name: string; photo: string | null; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(start);
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const shown = photo === undefined ? startPhoto : photo;
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr('');
    setBusy(true);
    try {
      const blob = await squareJpeg(f);
      const sb = createClient();
      const path = `${me}/grupo-${id}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error('No se pudo subir la foto.');
      setPhoto(sb.storage.from('avatars').getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No se pudo subir la foto.');
    }
    setBusy(false);
  };
  return (
    <Sheet title="Editar grupo" onClose={onClose}>
      <div className="ge">
        <label className="ge-ph">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt="Foto del grupo" /> : <span><Icon name="camera" size={26} /></span>}
          <small>{shown ? 'Cambiar foto' : 'Poner foto'}</small>
          <input type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {shown && <button type="button" className="ge-rm" onClick={() => setPhoto(null)}>Quitar foto</button>}
        <input className="in" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Nombre del grupo" aria-label="Nombre del grupo" />
        {err && <p className="formerr" role="alert">{err}</p>}
        <button
          type="button"
          className="btn acc"
          disabled={busy || !name.trim()}
          onClick={async () => {
            setBusy(true);
            const r = await updateGroup(id, name, photo);
            setBusy(false);
            if (!r.ok) return setErr(r.error ?? 'No se pudo guardar.');
            onClose();
            router.refresh();
          }}
        >
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Sheet>
  );
}
