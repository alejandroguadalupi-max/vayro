import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { clearRead } from './actions';
import { Submit } from '@/components/Submit';
import { cleanNotice } from '@/lib/clean';

export const metadata: Metadata = { title: 'Avisos' };

type N = { id: string; kind: string; title: string; body: string; href: string; read_at: string | null; created_at: string };

const ICON: Record<string, IconName> = { request: 'send', accepted: 'check', mutual: 'heart', play: 'cards', chat: 'chat', memory: 'spark', achievement: 'trophy', reminder: 'clock', system: 'bell' };

const clean = cleanNotice;

/** "ahora", "5 min", "3 h", "2 d", "4 sem": como en Instagram. */
function ago(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return 'ahora';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d} d` : `${Math.round(d / 7)} sem`;
}

export default async function NoticesPage() {
  await requireProfile('/avisos');
  const supabase = await createClient();
  const { data, error } = await supabase.from('notifications').select('id,kind,title,body,href,read_at,created_at').order('created_at', { ascending: false }).limit(100);
  const list = (data ?? []) as N[];
  // Al abrir la página, todo queda leído (se marca después de leerlos, así ves cuáles eran nuevos).
  if (list.some((n) => !n.read_at)) await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);

  // eslint-disable-next-line react-hooks/purity -- página de servidor: la hora de ahora es la de la petición
  const now = Date.now();
  const groups: [string, N[]][] = [
    ['Nuevas', list.filter((n) => !n.read_at)],
    ['Esta semana', list.filter((n) => n.read_at && now - new Date(n.created_at).getTime() < 7 * 864e5)],
    ['Antes', list.filter((n) => n.read_at && now - new Date(n.created_at).getTime() >= 7 * 864e5)],
  ];

  return (
    <div className="wrap page nt" style={{ maxWidth: 620 }}>
      <h1 className="nt-h">Avisos</h1>
      {error ? (
        <p className="nt-empty">Los avisos aún no están activos.</p>
      ) : list.length === 0 ? (
        <div className="nt-empty">
          <span className="nt-empty-ic"><Icon name="bell" size={26} /></span>
          <b>Nada por aquí</b>
          <p>Cuando alguien te guarde, te escriba o coincidáis una noche, aparecerá aquí.</p>
        </div>
      ) : (
        <>
          {groups.filter(([, g]) => g.length).map(([label, g]) => (
            <section key={label} className="nt-g">
              <h2>{label}</h2>
              <ul>
                {g.map((n) => {
                  const inner = (
                    <>
                      <span className={`nt-av ${n.kind}`}><Icon name={ICON[n.kind] ?? 'bell'} size={18} /></span>
                      <p className="nt-tx">
                        <b>{clean(n.title)}</b>
                        {n.body && <> {clean(n.body)}</>}
                        <time dateTime={n.created_at}> {ago(n.created_at, now)}</time>
                      </p>
                      {!n.read_at && <i className="nt-dot" aria-label="Nuevo" />}
                    </>
                  );
                  return <li key={n.id}>{n.href ? <Link href={n.href}>{inner}</Link> : <div>{inner}</div>}</li>;
                })}
              </ul>
            </section>
          ))}
          <form action={clearRead} className="nt-clear">
            <Submit className="btn ghost sm" pendingText="Borrando…">Borrar los leídos</Submit>
          </form>
        </>
      )}
    </div>
  );
}
