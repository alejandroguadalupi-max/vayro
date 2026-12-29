import type { PublicProfile } from './profile';
import type { ContactRow } from './contacts';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

function nameLines(full: string): string[] {
  const parts = full.trim().split(/\s+/);
  return [`N:${esc(parts.slice(1).join(' '))};${esc(parts[0] ?? '')};;;`, `FN:${esc(full.trim())}`];
}

/** vCard 3.0 con lo que el perfil muestra en el modo activo. Nada oculto entra aquí. */
export function vcardFromPublic(pub: PublicProfile, profileUrl: string): string {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', ...nameLines(pub.name || pub.handle)];
  if (pub.pro?.company) L.push(`ORG:${esc(pub.pro.company)}`);
  if (pub.pro?.role) L.push(`TITLE:${esc(pub.pro.role)}`);
  for (const l of [...(pub.pro?.links ?? []), ...pub.contact]) {
    if (l.kind === 'email') L.push(`EMAIL:${esc(l.value)}`);
    if (l.kind === 'whatsapp') L.push(`TEL;TYPE=CELL:${esc(l.value)}`);
    if (l.kind === 'phone') L.push(`TEL:${esc(l.value)}`);
    if (l.kind === 'web' || l.kind === 'linkedin') L.push(`URL:${esc(l.href)}`);
  }
  for (const s of pub.social) L.push(`X-SOCIALPROFILE;TYPE=${s.kind}:${esc(s.href)}`);
  L.push(`URL:${esc(profileUrl)}`, `NOTE:${esc(`Perfil TAP: ${profileUrl}`)}`, 'END:VCARD');
  return L.join('\r\n') + '\r\n';
}

export function vcardFromContact(c: ContactRow, siteUrl: string): string {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', ...nameLines(c.name)];
  if (c.company) L.push(`ORG:${esc(c.company)}`);
  if (c.role) L.push(`TITLE:${esc(c.role)}`);
  const k = c.links ?? {};
  if (k.email) L.push(`EMAIL:${esc(k.email)}`);
  if (k.whatsapp) L.push(`TEL;TYPE=CELL:${esc(k.whatsapp)}`);
  if (k.instagram) L.push(`X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/${esc(k.instagram)}`);
  if (k.linkedin) L.push(`URL:https://www.linkedin.com/in/${esc(k.linkedin)}`);
  if (k.web) L.push(`URL:https://${esc(k.web.replace(/^https?:\/\//, ''))}`);
  if (k.tap) L.push(`URL:${esc(`${siteUrl}/@${k.tap}`)}`);
  const note = [c.place && `Conocido en ${c.place}`, c.event, c.note].filter(Boolean).join(' · ');
  if (note) L.push(`NOTE:${esc(note)}`);
  L.push('END:VCARD');
  return L.join('\r\n') + '\r\n';
}
