'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { createMemory, type MemoryState } from '@/app/(app)/recuerdos/actions';
import { shrinkImage } from '@/lib/image-client';
import { Icon } from './Icon';

export type PhotoPartner = { id: string; name: string; connected: boolean };

/**
 * Foto juntos: se saca con la cámara frontal y se guarda en su ficha (y en vuestros recuerdos).
 * La otra persona tiene que aceptarla para que se comparta. Sin conexión todavía, se guarda en el móvil.
 */
export function PhotoTogether({ partner, note = '', title = 'Foto juntos', cta = 'Sacaos una foto juntos', onDone }: { partner: PhotoPartner; note?: string; title?: string; cta?: string; onDone?: () => void }) {
  const [s, action, pending] = useActionState<MemoryState, FormData>(createMemory, {});
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const first = partner.name.split(' ')[0];

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => {
    if (s.ok) onDone?.();
  }, [s.ok, onDone]);

  const reset = () => {
    setPhoto(null);
    setPreview(null);
  };

  if (s.ok) return <p className="pt-ok" role="status"><Icon name="check" /> Guardada en la ficha de {first}. Cuando la acepte, también la tendrá.</p>;
  if (!preview) {
    return (
      <label className="btn acc pt-cam">
        <Icon name="camera" />{cta}
        <input
          type="file"
          accept="image/*"
          capture="user"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setPhoto(f);
            setPreview(URL.createObjectURL(f));
          }}
        />
      </label>
    );
  }
  return (
    <div className="pt">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview} alt="Vuestra foto" />
      {partner.connected ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData();
            fd.set('partner', partner.id);
            fd.set('title', title);
            fd.set('note', note);
            if (photo) fd.set('photo', await shrinkImage(photo).catch(() => photo));
            startTransition(() => action(fd));
          }}
        >
          <label className="pt-consent">
            <input type="checkbox" required />
            <span>{first} está de acuerdo con guardar esta foto.</span>
          </label>
          {s.error && <p className="formerr" role="alert">{s.error}</p>}
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn acc" type="submit" disabled={pending}>{pending ? 'Guardando…' : 'Guardar en su ficha'}</button>
            <button className="btn ghost" type="button" onClick={reset} disabled={pending}>Repetir</button>
          </div>
        </form>
      ) : (
        <>
          <p className="small mute" style={{ textAlign: 'center' }}>Cuando {first} acepte tu tarjeta, las fotos juntos se guardarán en su ficha. De momento, guárdala en el móvil.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <a className="btn acc" href={preview} download="vayro-foto-juntos.jpg">Guardar en el móvil</a>
            <button className="btn ghost" type="button" onClick={reset}>Repetir</button>
          </div>
        </>
      )}
    </div>
  );
}
