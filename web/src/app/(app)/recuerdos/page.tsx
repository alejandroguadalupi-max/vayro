import type { Metadata } from 'next';
import Link from 'next/link';
import { Submit } from '@/components/Submit';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import { answerPhoto, deleteMemory } from './actions';

export const metadata: Metadata = { title: 'Recuerdos' };

type M = { id: string; created_by: string; partner_id: string; title: string; note: string; photo_path: string | null; photo_ok: boolean; created_at: string };

export default async function MemoriesPage() {
  const me = await requireProfile('/recuerdos');
  const supabase = await createClient();
  const { data, error } = await supabase.from('memories').select('id,created_by,partner_id,title,note,photo_path,photo_ok,created_at').order('created_at', { ascending: false }).limit(100);
  const list = (data ?? []) as M[];
  const otherOf = (m: M) => (m.created_by === me.id ? m.partner_id : m.created_by);
  const ids = [...new Set(list.map(otherOf))];
  const { data: cs } = ids.length ? await supabase.from('contacts').select('id,name,linked_profile_id').in('linked_profile_id', ids) : { data: [] };
  const who = new Map((cs ?? []).map((c) => [c.linked_profile_id as string, { name: c.name as string, id: c.id as string }]));
  // Fotos visibles: las mías siempre; las de la otra persona, si ya las he aceptado o para decidir si las acepto.
  const urls = await signedUrls('memories', list.map((m) => m.photo_path).filter((p): p is string => !!p));

  return (
    <div className="wrap page" style={{ maxWidth: 720 }}>
      <div className="ph">
        <div>
          <h1>Recuerdos</h1>
          <p>Momentos que habéis guardado juntos. Solo los veis las dos personas, y cualquiera de las dos puede borrarlos.</p>
        </div>
      </div>
      {error ? (
        <div className="empty"><h3>Los recuerdos aún no están activos</h3><p>Falta un paso de configuración en la base de datos.</p></div>
      ) : list.length === 0 ? (
        <div className="empty"><h3>Aún no hay recuerdos</h3><p>Al terminar una partida de <Link href="/afterdark">AFTER DARK</Link>, o desde la ficha de una conexión, podéis guardar un recuerdo.</p></div>
      ) : (
        <div className="memlist">
          {list.map((m) => {
            const o = who.get(otherOf(m));
            const mine = m.created_by === me.id;
            const url = m.photo_path ? urls.get(m.photo_path) : undefined;
            const pendingForMe = !mine && m.photo_path && !m.photo_ok;
            return (
              <article className="mem" key={m.id}>
                {url && (
                  <div className={`mem-photo ${pendingForMe ? 'pending' : ''}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Foto del recuerdo" loading="lazy" />
                    {mine && !m.photo_ok && <span className="mem-badge">Esperando a que {o?.name.split(' ')[0] ?? 'la otra persona'} la acepte</span>}
                  </div>
                )}
                <div className="mem-body">
                  <span className="mem-k">{new Date(m.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: me.timezone })} · con {o ? <Link href={`/contactos/${o.id}`}>{o.name}</Link> : 'una conexión'}</span>
                  {m.title && <h3>{m.title}</h3>}
                  {m.note && <p>{m.note}</p>}
                  {pendingForMe && (
                    <div className="mem-ask">
                      <span>{o?.name.split(' ')[0] ?? 'Tu conexión'} quiere compartir esta foto contigo. Solo se guarda si la aceptas.</span>
                      <div className="row">
                        <form action={answerPhoto}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="ok" value="1" /><Submit className="btn sm acc" pendingText="…">Aceptar foto</Submit></form>
                        <form action={answerPhoto}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="ok" value="0" /><Submit className="btn sm ghost" pendingText="…">Rechazar</Submit></form>
                      </div>
                    </div>
                  )}
                  <form action={deleteMemory} style={{ marginTop: 10 }}>
                    <input type="hidden" name="id" value={m.id} />
                    <Submit className="btn ghost sm" pendingText="Borrando…">Borrar recuerdo</Submit>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
