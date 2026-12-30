'use client';

import QRCode from 'qrcode';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';

type Props = { name: string; handle: string; tagline: string; photoUrl: string | null; qrUrl: string; view: 'night' | 'business' };

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = src;
  });

/** Fondo de pantalla de bloqueo (1170×2532) con tu foto, tu nombre y tu QR. Se genera en el móvil. */
async function wallpaper(p: Props): Promise<Blob> {
  const W = 1170;
  const H = 2532;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H);
  if (p.view === 'night') {
    bg.addColorStop(0, '#2a0f3d');
    bg.addColorStop(0.55, '#7a1f5c');
    bg.addColorStop(1, '#05040a');
  } else {
    bg.addColorStop(0, '#2F45FF');
    bg.addColorStop(1, '#05060c');
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Arriba queda libre para el reloj del móvil.
  const cx = W / 2;
  let y = 1010;
  const r = 120;
  g.save();
  g.beginPath();
  g.arc(cx, y, r, 0, Math.PI * 2);
  g.closePath();
  g.fillStyle = '#ffffff33';
  g.fill();
  g.clip();
  let drew = false;
  if (p.photoUrl) {
    try {
      const img = await loadImage(p.photoUrl);
      g.drawImage(img, cx - r, y - r, r * 2, r * 2);
      drew = true;
    } catch {}
  }
  g.restore();
  if (!drew) {
    g.fillStyle = '#fff';
    g.font = '600 96px Inter, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(p.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase(), cx, y + 4);
  }
  g.strokeStyle = '#fff';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(cx, y, r, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  y += r + 110;
  g.font = '700 84px Inter, system-ui, sans-serif';
  g.fillText(p.name.slice(0, 26), cx, y);
  if (p.tagline) {
    y += 70;
    g.font = '400 46px Inter, system-ui, sans-serif';
    g.globalAlpha = 0.85;
    g.fillText(p.tagline.slice(0, 40), cx, y);
    g.globalAlpha = 1;
  }

  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, p.qrUrl, { width: 560, margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0E0F12', light: '#FFFFFF' } });
  const box = 660;
  const bx = cx - box / 2;
  const by = y + 90;
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(bx, by, box, box, 56);
  g.fill();
  g.drawImage(qr, cx - 280, by + 50);
  g.font = '500 44px Inter, system-ui, sans-serif';
  g.fillText('Escanéame para guardar mi contacto', cx, by + box + 90);
  g.globalAlpha = 0.7;
  g.font = '600 40px Inter, system-ui, sans-serif';
  g.fillText('vayro', cx, H - 150);
  g.globalAlpha = 1;
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('canvas'))), 'image/png'));
}

export function CardTools(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    // Al volver a la app, se refresca: si has cambiado de modo, la tarjeta cambia de color.
    const onVisible = () => document.visibilityState === 'visible' && router.refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [router]);

  async function saveWallpaper() {
    setBusy(true);
    setMsg('');
    try {
      const blob = await wallpaper(p);
      const file = new File([blob], `vayro-${p.handle}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Fondo de pantalla Vayro' });
        setMsg('Elige «Guardar imagen» y ponla como fondo de pantalla de bloqueo.');
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        setMsg('Descargada. Ponla como fondo de pantalla de bloqueo desde Ajustes del móvil.');
      }
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') setMsg('No se pudo crear la imagen. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ marginTop: 18 }}>
      <button type="button" className="btn sec wide" onClick={saveWallpaper} disabled={busy}>
        <Icon name="dl" />{busy ? 'Creando la imagen…' : 'Fondo de pantalla con mi QR'}
      </button>
      {msg && <p className="small mute" role="status" style={{ textAlign: 'center' }}>{msg}</p>}
    </div>
  );
}
