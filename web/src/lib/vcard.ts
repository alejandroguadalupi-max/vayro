import type { PublicProfile } from './profile';
import type { ContactRow } from './contacts';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const tel = (s: string) => s.replace(/[^\d+]/g, '');

function nameLines(full: string): string[] {
  const parts = full.trim().split(/\s+/);
  return [`N:${esc(parts.slice(1).join(' '))};${esc(parts[0] ?? '')};;;`, `FN:${esc(full.trim())}`];
}

/** Las líneas de una vCard no deben pasar de 75 octetos: se parten con CRLF + espacio. */
export function fold(line: string): string {
  if (line.length <= 75) return line;
  const out = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) out.push(' ' + line.slice(i, i + 74));
  return out.join('\r\n');
}

const finish = (L: string[]) => L.map(fold).join('\r\n') + '\r\n';

export type VcardPhoto = { base64: string; type: 'JPEG' | 'PNG' };

/** vCard 3.0 con lo que el perfil muestra en el modo activo. Nada oculto entra aquí. */
export function vcardFromPublic(pub: PublicProfile, profileUrl: string, photo?: VcardPhoto | null): string {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', ...nameLines(pub.name || pub.handle)];
  if (pub.pro?.company) L.push(`ORG:${esc(pub.pro.company)}`);
  if (pub.pro?.role) L.push(`TITLE:${esc(pub.pro.role)}`);
  const phones = new Set<string>();
  for (const l of [...(pub.pro?.links ?? []), ...pub.contact]) {
    if (l.kind === 'email') L.push(`EMAIL;TYPE=INTERNET:${esc(l.value)}`);
    if ((l.kind === 'phone' || l.kind === 'whatsapp') && !phones.has(tel(l.value))) {
      phones.add(tel(l.value));
      L.push(`TEL;TYPE=CELL:${esc(l.value)}`);
    }
    if (l.kind === 'web' || l.kind === 'linkedin') L.push(`URL:${esc(l.href)}`);
  }
  for (const s of pub.social) L.push(`X-SOCIALPROFILE;TYPE=${s.kind}:${esc(s.href)}`);
  if (photo) L.push(`PHOTO;ENCODING=b;TYPE=${photo.type}:${photo.base64}`);
  L.push(`URL:${esc(profileUrl)}`, `NOTE:${esc(`Tarjeta Vayro: ${profileUrl}`)}`, 'END:VCARD');
  return finish(L);
}

export function vcardFromContact(c: ContactRow, siteUrl: string): string {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', ...nameLines(c.name)];
  if (c.company) L.push(`ORG:${esc(c.company)}`);
  if (c.role) L.push(`TITLE:${esc(c.role)}`);
  const k = c.links ?? {};
  if (k.email) L.push(`EMAIL;TYPE=INTERNET:${esc(k.email)}`);
  if (k.phone) L.push(`TEL;TYPE=CELL:${esc(k.phone)}`);
  if (k.whatsapp && (!k.phone || tel(k.phone) !== tel(k.whatsapp))) L.push(`TEL;TYPE=CELL:${esc(k.whatsapp)}`);
  if (k.instagram) L.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${esc(k.instagram)}`);
  if (k.linkedin) L.push(`URL:https://www.linkedin.com/in/${esc(k.linkedin)}`);
  if (k.web) L.push(`URL:https://${esc(k.web.replace(/^https?:\/\//, ''))}`);
  if (k.tap) L.push(`URL:${esc(`${siteUrl}/@${k.tap}`)}`);
  const note = [c.place && `Conocido en ${c.place}`, c.event, c.note].filter(Boolean).join(' · ');
  if (note) L.push(`NOTE:${esc(note)}`);
  L.push('END:VCARD');
  return finish(L);
}

/** Lee lo básico de una vCard escaneada en un QR (nombre, teléfono, email). */
export function parseVcard(text: string): { name: string; phone: string; email: string } | null {
  if (!/^BEGIN:VCARD/i.test(text.trim())) return null;
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const get = (key: string) => {
    const l = lines.find((x) => x.toUpperCase().startsWith(key + ':') || x.toUpperCase().startsWith(key + ';'));
    return l ? l.slice(l.indexOf(':') + 1).replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ').trim() : '';
  };
  let name = get('FN');
  if (!name) {
    const [last = '', first = ''] = get('N').split(';');
    name = `${first} ${last}`.trim();
  }
  return { name: name.slice(0, 80), phone: get('TEL').slice(0, 24), email: get('EMAIL').slice(0, 120) };
}
