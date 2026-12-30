import { parseVcard } from './vcard';

export type ScanResult =
  | { kind: 'vayro'; path: string }
  | { kind: 'vcard'; name: string; phone: string; email: string }
  | { kind: 'url'; url: string }
  | { kind: 'text'; text: string };

/**
 * Interpreta lo que lee la cámara.
 * Un QR de Vayro (/q/usuario, /@usuario o /c/CODIGO) abre su tarjeta con el formulario de guardar.
 * `hosts` son los dominios propios (producción, vista previa, local).
 */
export function classifyScan(raw: string, hosts: string[]): ScanResult {
  const text = raw.trim();
  const vc = parseVcard(text);
  if (vc) return { kind: 'vcard', ...vc };

  let u: URL | null = null;
  try {
    u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    u = null;
  }
  if (u && /\./.test(u.hostname)) {
    const own = hosts.map((h) => h.toLowerCase().replace(/^www\./, '')).includes(u.host.toLowerCase().replace(/^www\./, ''));
    if (own) {
      let m: RegExpMatchArray | null;
      if ((m = u.pathname.match(/^\/q\/([a-z0-9._]{3,24})\/?$/i))) return { kind: 'vayro', path: `/q/${m[1].toLowerCase()}?guardar=1` };
      if ((m = u.pathname.match(/^\/c\/([A-Z0-9]{6})\/?$/i))) return { kind: 'vayro', path: `/c/${m[1].toUpperCase()}?guardar=1` };
      if ((m = u.pathname.match(/^\/(?:@|u\/)([a-z0-9._]{3,24})\/?$/i))) return { kind: 'vayro', path: `/q/${m[1].toLowerCase()}?guardar=1` };
    }
    if (/^https?:\/\//i.test(text) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text)) return { kind: 'url', url: u.toString() };
  }
  return { kind: 'text', text: text.slice(0, 300) };
}
