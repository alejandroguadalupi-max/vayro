'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Confirmación tipo Instagram: título, texto corto, la acción en rojo y «Cancelar». */
export function Confirm({ title, text, action, onOk, onClose }: { title: string; text?: string; action: string; onOk: () => void | Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="cf" role="presentation" onClick={onClose}>
      <div className="cf-box" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="cf-t">
          <b>{title}</b>
          {text && <p>{text}</p>}
        </div>
        <button type="button" className="cf-ok" disabled={busy} onClick={async () => { setBusy(true); await onOk(); setBusy(false); onClose(); }}>{action}</button>
        <button type="button" className="cf-no" onClick={onClose}>Cancelar</button>
      </div>
    </div>,
    document.body,
  );
}
