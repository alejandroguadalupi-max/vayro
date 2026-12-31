import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { clearRead } from './actions';
import { Submit } from '@/components/Submit';

export const metadata: Metadata = { title: 'Avisos' };

type N = { id: string; kind: string; title: string; body: string; href: string; read_at: string | null; created_at: string };

const ICON: Record<string, IconName> = { request: 'send', accepted: 'check', mutual: 'heart', play: 'spark', memory: 'spark', achievement: 'trophy', reminder: 'clock', system: 'bell' };

export default async function NoticesPage() {
  const me = await requireProfile('/avisos');
  const supabase = await createClient();
  const { data, error } = await supabase.from('notifications').select('id,kind,title,body,href,read_at,created_at').order('created_at', { ascending: false }).limit(100);
  const list = (data ?? []) as N[];
  // Al abrir la página, todo queda leído (se marca después de leerlos, así ves cuáles eran nuevos).
  if (list.some((n) => !n.read_at)) await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);

  return (
    <div className="wrap page" style={{ maxWidth: 680 }}>
      <div className="ph">
        <div>
          <h1>Avisos</h1>
          <p>Solicitudes, intercambios aceptados e interés mutuo. Nada más: no te escribimos por cualquier cosa.</p>
        </div>
      </div>
      {error ? (
        <div className="empty"><h3>Los avisos aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : list.length === 0 ? (
        <div className="empty"><h3>Todo tranquilo</h3><p>Cuando alguien te envíe su tarjeta, acepte la tuya o el interés sea mutuo, lo verás aquí.</p></div>
      ) : (
        <>
          <div className="list">
            {list.map((n) => {
              const inner = (
                <>
                  <span className={`nt-ic ${n.kind}`}><Icon name={ICON[n.kind] ?? 'bell'} /></span>
                  <span className="t">
                    <b>{n.title}{!n.read_at && <i className="nt-new" aria-label="Nuevo" />}</b>
                    {n.body && <span style={{ whiteSpace: 'normal' }}>{n.body}</span>}
                    <span className="small">{new Date(n.created_at).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: me.timezone })}</span>
                  </span>
                  {n.href && <Icon name="chev" />}
                </>
              );
              return n.href ? (
                <Link key={n.id} className="li" href={n.href} style={{ textDecoration: 'none' }}>{inner}</Link>
              ) : (
                <div key={n.id} className="li" style={{ cursor: 'default' }}>{inner}</div>
              );
            })}
          </div>
          <form action={clearRead} style={{ marginTop: 14 }}>
            <Submit className="btn ghost sm" pendingText="Borrando…">Borrar los leídos</Submit>
          </form>
        </>
      )}
    </div>
  );
}
