'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';

/** Tu enlace de RRPP: copiarlo o compartirlo. */
export function ShareLink({ url, code }: { url: string; code: string }) {
  const [ok, setOk] = useState(false);
  const share = async () => {
    const text = '¿Dónde sales este finde? Mira a dónde va todo el mundo y pilla tu entrada:';
    try {
      if (navigator.share) return await navigator.share({ title: 'Vayro', text, url });
      await navigator.clipboard.writeText(url);
      setOk(true);
      window.setTimeout(() => setOk(false), 2000);
    } catch {}
  };
  return (
    <button type="button" className="rp-link" onClick={share}>
      <span><small>Tu enlace · {code}</small><b>{url.replace(/^https?:\/\//, '')}</b></span>
      <span className="rp-link-go">{ok ? <><Icon name="check" size={16} />Copiado</> : <><Icon name="send" size={16} />Compartir</>}</span>
    </button>
  );
}
