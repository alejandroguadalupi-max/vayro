'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { deleteStatus } from './actions';

type Item = { id: string; url: string; caption: string; venue: string | null };

/** Las fotos de una noche. Toca para verla en grande (y borrarla si quieres). */
export function ArchiveGrid({ items }: { items: Item[] }) {
  const [zoom, setZoom] = useState<Item | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <div className="arch-g">
        {items.map((it) => (
          <button key={it.id} type="button" className="arch-t" onClick={() => setZoom(it)} aria-label={it.caption || 'Ver foto'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.url} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      {zoom && (
        <div className="ig-zoom arch-z" role="dialog" aria-modal="true" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom.url} alt={zoom.caption} />
          {(zoom.caption || zoom.venue) && <p className="sv-cap">{[zoom.venue, zoom.caption].filter(Boolean).join(' · ')}</p>}
          <button
            type="button"
            className="btn sm bad arch-del"
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              if (!confirm('¿Borrar esta foto para siempre?')) return;
              start(async () => {
                await deleteStatus(zoom.id);
                setZoom(null);
                router.refresh();
              });
            }}
          >
            <Icon name="trash" size={15} />Borrar
          </button>
        </div>
      )}
    </>
  );
}
