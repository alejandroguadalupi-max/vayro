'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { classifyScan, type ScanResult } from '@/lib/scan';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type JsQR = (data: Uint8ClampedArray, w: number, h: number, o?: { inversionAttempts?: 'dontInvert' | 'attemptBoth' }) => { data: string } | null;

async function makeDecoder(): Promise<(src: HTMLVideoElement | HTMLImageElement, canvas: HTMLCanvasElement) => Promise<string | null>> {
  const BD = (globalThis as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  if (BD) {
    try {
      const formats = (await BD.getSupportedFormats?.()) ?? ['qr_code'];
      if (formats.includes('qr_code')) {
        const det = new BD({ formats: ['qr_code'] });
        return async (src) => (await det.detect(src))[0]?.rawValue ?? null;
      }
    } catch {}
  }
  // Safari en iPhone no trae BarcodeDetector: usamos jsQR, que se carga solo aquí.
  const jsQR = (await import('jsqr')).default as unknown as JsQR;
  return async (src, canvas) => {
    const w0 = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
    const h0 = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
    if (!w0 || !h0) return null;
    const k = Math.min(1, 720 / Math.max(w0, h0));
    const w = Math.round(w0 * k);
    const h = Math.round(h0 * k);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(src, 0, 0, w, h);
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' })?.data ?? null;
  };
}

export function Scanner({ hosts }: { hosts: string[] }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const gen = useRef(0);
  const [state, setState] = useState<'idle' | 'starting' | 'live' | 'opening' | 'error'>('idle');
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);

  const stop = useCallback(() => {
    gen.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const handle = useCallback(
    (raw: string) => {
      const r = classifyScan(raw, [...hosts, window.location.host]);
      if (navigator.vibrate) navigator.vibrate(30);
      stop();
      if (r.kind === 'vayro') {
        setState('opening');
        window.location.assign(r.path);
        return;
      }
      if (r.kind === 'vcard') {
        const q = new URLSearchParams({ name: r.name, phone: r.phone, email: r.email, desde: 'qr' });
        router.push(`/contactos/nuevo?${q}`);
        setState('opening');
        return;
      }
      setResult(r);
      setState('idle');
    },
    [hosts, router, stop],
  );

  const start = useCallback(async () => {
    setError('');
    setResult(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setState('error');
      setError('Este navegador no deja usar la cámara aquí. Prueba con «Subir foto del QR».');
      return;
    }
    setState('starting');
    const my = ++gen.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
      if (my !== gen.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      setState('live');
      const decode = await makeDecoder();
      let last = 0;
      const tick = async (t: number) => {
        if (!stream.current) return;
        if (t - last > 140 && v.readyState >= 2) {
          last = t;
          try {
            const raw = await decode(v, canvas.current!);
            if (raw) return handle(raw);
          } catch {}
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (e) {
      if (my !== gen.current) return;
      stop();
      setState('error');
      const name = (e as { name?: string })?.name;
      setError(
        name === 'NotAllowedError'
          ? 'Has bloqueado la cámara. Actívala en los ajustes del navegador para este sitio, o usa «Subir foto del QR».'
          : name === 'NotFoundError'
            ? 'No encontramos ninguna cámara.'
            : 'No se pudo abrir la cámara. Prueba con «Subir foto del QR».',
      );
    }
  }, [handle, stop]);

  useEffect(() => {
    // La cámara se abre sola al entrar; fuera del render para no encadenar actualizaciones.
    const t = setTimeout(start, 0);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [start, stop]);

  async function fromFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = url; });
      const raw = await (await makeDecoder())(img, canvas.current!);
      if (raw) handle(raw);
      else setError('No vemos ningún QR en esa foto. Acércate más y que salga entero.');
    } catch {
      setError('No se pudo leer la foto.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div style={{ marginTop: 18 }}>
      <div className={`scanbox ${state}`}>
        <video ref={video} playsInline muted aria-label="Vista de la cámara" />
        <span className="scanframe" aria-hidden="true"><i /><i /><i /><i /></span>
        {state === 'starting' && <span className="scanmsg">Abriendo la cámara…</span>}
        {state === 'opening' && <span className="scanmsg">Abriendo su tarjeta…</span>}
        {(state === 'idle' || state === 'error') && (
          <button type="button" className="btn acc scanmsg" onClick={start}><Icon name="scan" />{result ? 'Escanear otro' : 'Activar la cámara'}</button>
        )}
      </div>
      <canvas ref={canvas} hidden />
      {error && <p className="notice warn" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      {result?.kind === 'url' && (
        <div className="card" style={{ marginTop: 12 }}>
          <h3>Este QR no es de Vayro</h3>
          <p className="small mute" style={{ wordBreak: 'break-all', marginTop: 6 }}>{result.url}</p>
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn sec sm" href={result.url} target="_blank" rel="noopener noreferrer nofollow">Abrir enlace</a>
            <Link className="btn sm" href={`/contactos/nuevo?${new URLSearchParams({ link: result.url, desde: 'qr' })}`}>Guardar como contacto</Link>
          </div>
        </div>
      )}
      {result?.kind === 'text' && (
        <div className="card" style={{ marginTop: 12 }}>
          <h3>Hemos leído un texto</h3>
          <p className="small" style={{ wordBreak: 'break-word', marginTop: 6 }}>{result.text}</p>
        </div>
      )}

      <label className="btn sec wide" style={{ marginTop: 12 }}>
        <Icon name="dl" />Subir foto del QR
        <input type="file" accept="image/*" style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} onChange={(e) => fromFile(e.target.files?.[0])} />
      </label>
    </div>
  );
}
