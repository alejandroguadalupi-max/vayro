import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { ContactName } from '@/components/ContactName';
import { Icon } from '@/components/Icon';
import { PhotoTogether } from '@/components/PhotoTogether';
import { Submit } from '@/components/Submit';
import { asStyle, themeOf } from '@/lib/cardstyle';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { signedUrls } from '@/lib/uploads';
import type { ContactRow } from '@/lib/contacts';
import { openChat } from '../../chats/actions';
import { Danger, Notes } from './Notes';

export const metadata: Metadata = { title: 'Persona' };

type Mem = { id: string; created_by: string; photo_path: string | null; photo_ok: boolean; created_at: string };

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const me = await requireProfile(`/contactos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contacts').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const c = data as ContactRow;
  const other = c.linked_profile_id;
  const [connected, mems] = other
    ? await Promise.all([
        supabase.rpc('vy_connected_with', { p_other: other }).then((r) => r.data === true),
        supabase
          .from('memories')
          .select('id,created_by,photo_path,photo_ok,created_at')
          .or(`created_by.eq.${other},partner_id.eq.${other}`)
          .not('photo_path', 'is', null)
          .order('created_at', { ascending: false })
          .limit(12)
          .then((r) => (r.data ?? []) as Mem[]),
      ])
    : [false, [] as Mem[]];
  // Fotos: las mías siempre; las suyas, cuando las acepto (se aceptan en Recuerdos).
  const photos = mems.filter((m) => m.created_by === me.id || m.photo_ok);
  const waiting = mems.filter((m) => m.created_by !== me.id && !m.photo_ok).length;
  const urls = await signedUrls('memories', photos.map((m) => m.photo_path!));
  const first = c.name.split(' ')[0];
  const cardHref = c.links?.tap ? `/@${c.links.tap}` : c.card ? `/contactos/${c.id}/tarjeta` : null;
  const th = themeOf(asStyle(c.card?.style).theme);
  const since = new Date(c.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: me.timezone });

  return (
    <div className="wrap page cpage" style={{ maxWidth: 620 }}>
      <Link className="btn ghost sm" href="/contactos" style={{ paddingLeft: 0 }}><Icon name="back" />Personas</Link>

      <div className="chead">
        <Avatar name={c.name} photoUrl={c.card?.photoUrl ?? null} size="lg" />
        <div style={{ flex: 1 }}>
          <ContactName id={c.id} initial={c.name} ask={nuevo === '1'} />
          <p className="small mute">Os guardasteis el {since}</p>
        </div>
      </div>

      {cardHref && (
        <Link className="cardbtn" href={cardHref} style={{ ['--ca' as string]: th.a, ['--cb' as string]: th.b }}>
          <span className="cardbtn-ic"><Icon name="card" /></span>
          <span><b>Ver su tarjeta</b><small>Sus redes, su teléfono y todo lo que comparte</small></span>
          <Icon name="chev" />
        </Link>
      )}

      {nuevo === '1' && other && (
        <Link className="hruleta" href={`/ruleta?c=${c.id}`}>
          <span className="hruleta-wheel" aria-hidden />
          <span>
            <b>Girad la ruleta</b>
            <small>Un reto picante para los dos, ahora que estáis juntos.</small>
          </span>
          <Icon name="chev" />
        </Link>
      )}

      {other && (connected ? (
        <div className="cacts">
          <form action={openChat}><input type="hidden" name="other" value={other} /><Submit className="btn sec wide" pendingText="Abriendo…"><Icon name="chat" />Mensaje</Submit></form>
          <Link className="btn sec" href={`/ruleta?c=${c.id}`}>😈 Ruleta</Link>
        </div>
      ) : (
        <p className="notice" style={{ marginTop: 16 }}>Cuando {first} acepte tu tarjeta podréis chatear. Ya le ha llegado un aviso.</p>
      ))}

      {other && (
        <section className="cphotos">
          <h2>Fotos juntos</h2>
          {photos.length > 0 && (
            <div className="cphotos-g">
              {photos.map((m) => {
                const u = urls.get(m.photo_path!);
                return u ? (
                  <a key={m.id} href={u} target="_blank" rel="noopener noreferrer" className={m.photo_ok ? '' : 'wait'}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="Foto juntos" loading="lazy" />
                    {!m.photo_ok && <span>Pendiente</span>}
                  </a>
                ) : null;
              })}
            </div>
          )}
          {waiting > 0 && <Link className="small" href="/recuerdos">{first} quiere compartir {waiting === 1 ? 'una foto' : `${waiting} fotos`} contigo: acéptalas en Recuerdos</Link>}
          <PhotoTogether partner={{ id: other, name: c.name, connected }} cta={photos.length ? 'Otra foto juntos' : 'Sacaos una foto juntos'} />
        </section>
      )}

      <Notes id={c.id} initial={c.note ?? ''} name={first} />
      <Danger id={c.id} name={first} />
    </div>
  );
}
