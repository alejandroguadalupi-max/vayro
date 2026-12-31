import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { MeetCalendar, type Met } from '@/components/MeetCalendar';
import { getHasPassword, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { localDate } from '@/lib/contacts';

export const metadata: Metadata = { title: 'Inicio' };

type Row = { id: string; name: string; met_on: string; photo: string | null };

export default async function PanelPage() {
  const me = await requireProfile('/panel');
  const first = me.display_name ? me.display_name.split(' ')[0] : '';
  const today = localDate(me.timezone);
  const supabase = await createClient();
  const [needsPassword, { data }] = await Promise.all([
    getHasPassword().then((x) => !x),
    // Solo lo que pinta el calendario (sin la tarjeta entera): el último año.
    supabase.from('contacts').select('id,name,met_on,photo:card->>photoUrl').gte('met_on', localDate(me.timezone, -366)).order('met_on', { ascending: false }).limit(800),
  ]);
  const people: Met[] = ((data ?? []) as Row[]).map((r) => ({ id: r.id, name: r.name, photo: r.photo ?? null, day: r.met_on }));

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

      <Link className="hact hscan" href="/escanear">
        <Icon name="scan" />
        <span><b>Escanear su tarjeta</b><small>Os guardáis los dos y se abre vuestro chat</small></span>
      </Link>

      <MeetCalendar people={people} today={today} />
    </div>
  );
}
