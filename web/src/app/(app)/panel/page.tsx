import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { ModeHero } from '@/components/ModeHero';
import { QR } from '@/components/QR';
import { Submit } from '@/components/Submit';
import { PauseToggle } from '@/components/PauseToggle';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/env';
import { dayDiff, localDate, relativeDay, STATUS_LABEL, type ContactRow } from '@/lib/contacts';
import { VIEW_LABEL } from '@/lib/profile';
import { acceptRequest, blockRequest, ignoreRequest, reminderDone } from '../actions';

export const metadata: Metadata = { title: 'Panel' };

type Req = { id: string; kind: 'lite' | 'tap'; view: 'social' | 'business' | null; name: string; instagram: string; phone: string; message: string; via: string; created_at: string };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const supabase = await createClient();
  const today = localDate(me.timezone);
  const weekAgo = localDate(me.timezone, -7);
  const weekStart = (() => {
    const d = new Date(today + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  })();

  const [reqs, reminders, recent, newCount, visits, devices] = await Promise.all([
    supabase.from('exchange_requests').select('id,kind,view,name,instagram,phone,message,via,created_at').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(20),
    supabase.from('contacts').select('*').not('reminder_on', 'is', null).eq('reminder_done', false).order('reminder_on').limit(6),
    supabase.from('contacts').select('*').order('met_on', { ascending: false }).order('created_at', { ascending: false }).limit(5),
    supabase.from('contacts').select('id', { count: 'exact', head: true }).gte('met_on', weekAgo),
    supabase.from('profile_visits').select('count').eq('week_start', weekStart),
    supabase.from('devices').select('code,status').eq('status', 'active').limit(1),
  ]);
  const requests = (reqs.data ?? []) as Req[];
  const rems = (reminders.data ?? []) as ContactRow[];
  const recents = (recent.data ?? []) as ContactRow[];
  const visitTotal = (visits.data ?? []).reduce((a, r) => a + (r.count as number), 0);
  const device = devices.data?.[0];
  const profileUrl = `${SITE_URL}/@${me.handle}`;

  return (
    <div className="wrap page">
      <div className="ph">
        <div>
          <h1>Hola{me.display_name ? `, ${me.display_name.split(' ')[0]}` : ''}</h1>
          <p>{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: me.timezone })}</p>
        </div>
        <Link className="btn sec" href={`/@${me.handle}`}>Ver mi tarjeta pública</Link>
      </div>

      <div className="quick">
        <Link href="/qr"><Icon name="qr" /><span>Mi QR</span></Link>
        <Link href="/escanear"><Icon name="scan" /><span>Escanear</span></Link>
        <Link href="/contactos"><Icon name="cards" /><span>Tarjetas</span></Link>
        <Link href="/calendario"><Icon name="cal" /><span>Calendario</span></Link>
        <Link href="/liga"><Icon name="trophy" /><span>Liga Night</span></Link>
      </div>

      <div className="dgrid">
        <div className="stack">
          <PauseToggle paused={me.paused} />
          {!me.paused && <ModeHero profile={me} />}

          <p className="sec-t">Te han enviado su tarjeta · {requests.length}</p>
          {requests.length === 0 ? (
            <div className="empty"><h3>Bandeja vacía</h3><p>Cuando alguien te envíe su contacto tras tocar tu funda o escanear tu QR, aparecerá aquí. Tú decides si lo guardas.</p></div>
          ) : (
            <div className="list">
              {requests.map((r) => (
                <div className="li" key={r.id} style={{ cursor: 'default', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <Avatar name={r.name} />
                  <span className="t" style={{ flex: '1 1 200px' }}>
                    <b>{r.name} <span className={`tag ${r.kind === 'tap' ? 'acc' : ''}`} style={{ marginLeft: 4 }}>{r.kind === 'tap' ? `Tarjeta Vayro · ${VIEW_LABEL[r.view ?? 'social']}` : 'Tarjeta exprés'}</span></b>
                    <span style={{ whiteSpace: 'normal' }}>{[r.instagram && `@${r.instagram}`, r.phone].filter(Boolean).join(' · ')}</span>
                    {r.message && <span style={{ whiteSpace: 'normal', color: 'var(--ink)', marginTop: 4 }}>“{r.message}”</span>}
                    <span className="small">{r.via === 'nfc' ? 'Tras un toque a tu funda' : r.via === 'qr' ? 'Desde tu QR' : 'Desde tu enlace'} · {new Date(r.created_at).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: me.timezone })}</span>
                  </span>
                  <span className="row" style={{ flex: '1 1 100%', justifyContent: 'flex-end' }}>
                    <form action={blockRequest}><input type="hidden" name="id" value={r.id} /><Submit className="btn ghost sm" pendingText="…">Bloquear</Submit></form>
                    <form action={ignoreRequest}><input type="hidden" name="id" value={r.id} /><Submit className="btn sec sm" pendingText="…">Ignorar</Submit></form>
                    <form action={acceptRequest}><input type="hidden" name="id" value={r.id} /><Submit className="btn sm" pendingText="Guardando…">Guardar</Submit></form>
                  </span>
                </div>
              ))}
            </div>
          )}

          <p className="sec-t">Seguimientos</p>
          {rems.length === 0 ? (
            <div className="empty"><h3>Nada pendiente</h3><p>Al guardar a alguien puedes pedir que te lo recordemos.</p></div>
          ) : (
            <div className="list">
              {rems.map((c) => {
                const n = dayDiff(c.reminder_on!, today);
                return (
                  <div className="li" key={c.id}>
                    <Avatar name={c.name} />
                    <Link className="t" href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                      <b>{c.reminder_text || `Seguimiento con ${c.name}`}</b>
                      <span>{c.name} · {c.event || c.place || c.category}</span>
                    </Link>
                    <span className={`tag ${n < 0 ? 'bad' : n === 0 ? 'warn' : ''}`}>{n < 0 ? `Vencido ${relativeDay(c.reminder_on!, today)}` : relativeDay(c.reminder_on!, today)}</span>
                    <form action={reminderDone}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="icobtn" type="submit" aria-label="Marcar como hecho" title="Hecho"><Icon name="check" /></button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <h3>Tu enlace</h3>
            <p className="mute small" style={{ marginTop: 4, wordBreak: 'break-all' }}>{profileUrl.replace(/^https?:\/\//, '')}</p>
            <div className="row" style={{ marginTop: 14, alignItems: 'flex-start' }}>
              <QR value={`${SITE_URL}/q/${me.handle}`} label="Código QR de tu perfil" />
              <div className="stack" style={{ flex: 1, minWidth: 140 }}>
                <a className="btn sec sm wide" href={`/@${me.handle}/vcard`}><Icon name="card" />Mi vCard</a>
                <Link className="btn sec sm wide" href="/editor">Editar perfil</Link>
              </div>
            </div>
            <p className="small mute" style={{ marginTop: 12 }}>
              {device
                ? <>Tu funda apunta a <b>/c/{device.code}</b>. Esa dirección no cambia nunca: el servidor decide qué modo mostrar.</>
                : <>Aún no has activado ninguna funda. El QR funciona igual. <Link href="/ajustes#fundas">Activar una funda</Link></>}
            </p>
          </div>

          <div className="card">
            <h3>Esta semana</h3>
            <div className="grid3" style={{ marginTop: 14, gap: 10, gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
              <div><div className="kpi">{newCount.count ?? 0}</div><p className="small mute">personas nuevas</p></div>
              <div><div className="kpi">{rems.length}</div><p className="small mute">seguimientos</p></div>
              <div><div className="kpi">{me.visit_counter ? visitTotal : '—'}</div><p className="small mute">{me.visit_counter ? 'visitas al perfil' : 'contador apagado'}</p></div>
            </div>
            <p className="small mute" style={{ marginTop: 12 }}>Las visitas son un total anónimo. Vayro no guarda quién te ha visto.</p>
          </div>

          <div>
            <p className="sec-t" style={{ marginTop: 4 }}>Recientes</p>
            {recents.length === 0 ? (
              <div className="empty"><p>Aún no has guardado a nadie.</p><Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear un QR</Link></div>
            ) : (
              <div className="list">
                {recents.map((c) => (
                  <Link className="li" key={c.id} href={`/contactos/${c.id}`} style={{ textDecoration: 'none' }}>
                    <Avatar name={c.name} />
                    <span className="t"><b>{c.name}</b><span>{[c.category, c.event || c.place, relativeDay(c.met_on, today)].filter(Boolean).join(' · ')}</span></span>
                    <span className="tag">{STATUS_LABEL[c.status]}</span>
                  </Link>
                ))}
              </div>
            )}
            <Link className="btn ghost sm" href="/contactos" style={{ marginTop: 8 }}>Ver todos <Icon name="chev" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
