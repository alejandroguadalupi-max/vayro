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
          .limit(50)
          .then((r) => (r.data ?? []) as Mem[]),
      ])
    : [false, [] as Mem[]];
  // Fotos: las mías siempre; las suyas, cuando las acepto (se aceptan en Recuerdos).
  // En la ficha solo sale la última; todas están en Recuerdos.
  const photos = mems.filter((m) => m.created_by === me.id || m.photo_ok);
  const waiting = mems.filter((m) => m.created_by !== me.id && !m.photo_ok).length;
  const photo = photos[0] ?? null;
  const total = photos.length;
  const urls = await signedUrls('memories', photo ? [photo.photo_path!] : []);
  const photoUrl = photo ? urls.get(photo.photo_path!) : undefined;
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
          <h2>Vuestra foto</h2>
          <div className="duo">
            <figure className="duo-a">
              {c.card?.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.card.photoUrl} alt={`Foto de perfil de ${first}`} />
              ) : (
                <span className="duo-ini"><Avatar name={c.name} size="lg" /></span>
              )}
              <figcaption>{first}</figcaption>
            </figure>
            <span className="duo-plus" aria-hidden>+</span>
            <figure className={`duo-b${photo ? '' : ' empty'}`}>
              {photo && photoUrl ? (
                <a href={photoUrl} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl} alt="Vuestra foto juntos" />
                  {!photo.photo_ok && <span className="duo-wait">Esperando a que la acepte</span>}
                </a>
              ) : (
                <span className="duo-empty"><Icon name="camera" /><small>Aún no tenéis foto juntos</small></span>
              )}
              <figcaption>Juntos</figcaption>
            </figure>
          </div>
          {waiting > 0 && <Link className="small" href="/recuerdos">{first} quiere compartir {waiting === 1 ? 'una foto' : `${waiting} fotos`} contigo: acéptala en Recuerdos</Link>}
          <PhotoTogether partner={{ id: other, name: c.name, connected }} cta={photo ? 'Cambiar por otra foto' : 'Sacaos una foto juntos'} />
          {total > 1 && <Link className="small cphotos-all" href={`/recuerdos?con=${c.id}`}>Ver las {total} fotos con {first} en Recuerdos</Link>}
        </section>
      )}

      <Notes id={c.id} initial={c.note ?? ''} name={first} />
      <Danger id={c.id} name={first} />
    </div>
  );
}
