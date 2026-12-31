import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';

export const metadata: Metadata = { title: 'Inicio' };

type Person = { id: string; name: string; card: { photoUrl?: string | null } | null };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const needsPassword = !(await getHasPassword());
  const supabase = await createClient();
  const { data } = await supabase
    .from('contacts')
    .select('id,name,card')
    .gte('met_on', localDate(me.timezone, -1))
    .order('created_at', { ascending: false })
    .limit(30);
  const people = (data ?? []) as Person[];

  return (
    <div className="wrap page home">
      {needsPassword && (
        <Link className="notice pwnotice" href="/ajustes#contrasena">
          <Icon name="lock" /> <span><b>Crea una contraseña</b> para entrar sin esperar el código del correo.</span> <Icon name="chev" />
        </Link>
      )}
      <div className="hhead">
        <p className="hkick"><Icon name="moon" size={14} /> Night</p>
        <h1>{first ? `Esta noche, ${first}` : 'Esta noche'}</h1>
      </div>

      <Link className="hruleta" href="/ruleta">
        <span className="hruleta-wheel" aria-hidden />
        <span>
          <b>La Ruleta</b>
          <small>Preguntas, confesiones, retos tontos y una foto juntos. Para romper el hielo.</small>
        </span>
        <Icon name="chev" />
      </Link>

      <Link className="hact hscan" href="/escanear">
        <Icon name="scan" />
        <span><b>Escanear su tarjeta</b><small>Os guardáis los dos y se abre vuestro chat</small></span>
      </Link>

      <section>
        <div className="hsec"><h2>Gente de esta noche</h2>{people.length > 0 && <Link href="/contactos">Ver todas</Link>}</div>
        {people.length === 0 ? (
          <div className="empty slim">
            <p>Todavía nadie. Escanea su tarjeta o deja que escaneen la tuya: os guardáis los dos y podéis chatear.</p>
          </div>
        ) : (
          <div className="faces">
            {people.slice(0, 12).map((c) => (
              <Link key={c.id} href={`/contactos/${c.id}`} className="face">
                <Avatar name={c.name} photoUrl={c.card?.photoUrl ?? null} size="md" />
                <span>{c.name.split(' ')[0]}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
