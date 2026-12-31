'use client';

import { startTransition, useActionState, useState } from 'react';
import { Icon } from '@/components/Icon';
import { shrinkImage } from '@/lib/image-client';
import { createMemory, type MemoryState } from './actions';

/** Guardar un recuerdo (VAYRO SNAP). La cámara nunca se abre sola: la foto la eliges tú. */
export function MemoryForm({ partnerId, partnerName, gameId, title, dark }: { partnerId: string; partnerName: string; gameId?: string; title?: string; dark?: boolean }) {
  const [s, action, pending] = useActionState<MemoryState, FormData>(createMemory, {});
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  if (s.ok) return <p className={`snap-ok ${dark ? 'dark' : ''}`} role="status"><Icon name="check" /> Recuerdo guardado.{photo ? ` La foto se compartirá cuando ${partnerName} la acepte.` : ''}</p>;

  return (
    <form
      className={`snap ${dark ? 'dark' : ''}`}
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete('photo');
        if (photo) fd.set('photo', await shrinkImage(photo).catch(() => photo));
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="partner" value={partnerId} />
      {gameId && <input type="hidden" name="game" value={gameId} />}
      <input type="hidden" name="title" value={title ?? ''} />
      <label className="f"><span>Describe el momento</span><textarea className="in" name="note" maxLength={500} placeholder="Lo que no queréis olvidar de esta noche" style={{ minHeight: 70 }} /></label>
      <div className="snap-photo">
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Foto elegida" />
            <button type="button" className="btn ghost sm" onClick={() => { setPhoto(null); setPreview(null); }}>Quitar foto</button>
          </>
        ) : (
          <label className="btn sec sm" style={{ cursor: 'pointer' }}>
            <Icon name="plus" />Añadir una foto (opcional)
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setPhoto(f);
                setPreview(URL.createObjectURL(f));
              }}
            />
          </label>
        )}
      </div>
      {photo && (
        <label className="row small" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="checkbox" required style={{ width: 20, height: 20, marginTop: 2, flex: 'none' }} />
          <span>{partnerName} está de acuerdo con esta foto. Además, tendrá que aceptarla antes de que se comparta.</span>
        </label>
      )}
      {s.error && <p className="formerr" role="alert">{s.error}</p>}
      <button type="submit" className={dark ? 'ad-btn' : 'btn acc'} disabled={pending}>{pending ? 'Guardando…' : 'Guardar recuerdo'}</button>
    </form>
  );
}
