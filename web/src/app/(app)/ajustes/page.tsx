import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Submit } from '@/components/Submit';
import { PauseToggle } from '@/components/PauseToggle';
import { SalirSettings } from '@/components/ModeChooser';
import { meets } from '@/lib/profile';
import { Icon } from '@/components/Icon';
import { getHasPassword, getUserEmail, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { SITE_HOST } from '@/lib/env';
import { signOut } from '../actions';
import { unblock } from './actions';
import { DeleteAccountForm, HandleForm, PasswordForm, PrivacyForm } from './Forms';

export const metadata: Metadata = { title: 'Ajustes' };

type Block = { id: string; label: string; created_at: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ contrasena?: string }> }) {
  const reset = (await searchParams).contrasena === '1';
  const me = await requireProfile('/ajustes');
  const [email, hasPassword] = await Promise.all([getUserEmail(), getHasPassword()]);
  const supabase = await createClient();
  const { data: blks } = await supabase.from('blocks').select('id,label,created_at').order('created_at', { ascending: false });
  const blocks = (blks ?? []) as Block[];

  return (
    <div className="wrap page">
      <div className="ph">
        <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
          <Avatar name={me.display_name || me.handle} photoUrl={me.photo_url} size="md" />
          <div><h1 style={{ fontSize: 30 }}>{me.display_name || `@${me.handle}`}</h1><p className="mute">@{me.handle}</p></div>
        </div>
        <div className="row">
          <form action={signOut}><Submit className="btn sec" pendingText="Saliendo…">Cerrar sesión</Submit></form>
        </div>
      </div>
      <div className="quick">
        <Link href="/editor"><Icon name="user" /><span>Editar perfil</span></Link>
        <Link href={`/@${me.handle}`}><Icon name="card" /><span>Cómo me ven</span></Link>
        <Link href="/qr"><Icon name="qr" /><span>Mi tarjeta</span></Link>
        <Link href="/recuerdos"><Icon name="image" /><span>Fotos juntos</span></Link>
      </div>
      {reset && <p className="notice" style={{ marginBottom: 16 }}>Has entrado con un código. Crea tu contraseña nueva en «Contraseña».</p>}
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <div className="card">
            <h3>Cuenta</h3>
            <p className="small mute" style={{ marginTop: 4 }}>Accedes con <b>{email}</b>.</p>
            <div style={{ marginTop: 14 }}><HandleForm current={me.handle} siteHost={SITE_HOST} /></div>
          </div>
          <div className="card" id="contrasena">
            <h3>Contraseña</h3>
            <p className="small mute" style={{ marginTop: 4, marginBottom: 14 }}>
              {hasPassword ? 'Entras con tu email y tu contraseña. Puedes cambiarla aquí.' : 'Crea una para entrar con email y contraseña, sin esperar el código del correo.'}
            </p>
            <PasswordForm has={hasPassword} />
          </div>
          <div id="pausa">
            <PauseToggle paused={me.paused} />
            <p className="small mute" style={{ marginTop: 8 }}>La pausa afecta a todo a la vez: tu QR y tu enlace.</p>
          </div>
          <div className="card" id="salir">
            <h3>Cómo usas Vayro</h3>
            <div style={{ marginTop: 12 }}><SalirSettings meet={meets(me)} pub={me.salir_public !== false} /></div>
          </div>
          <div className="card" id="privacidad">
            <h3>Privacidad</h3>
            <div style={{ marginTop: 12 }}><PrivacyForm policy={me.request_policy} counter={me.visit_counter} /></div>
          </div>
          <div className="card flat">
            <h3>Siempre así</h3>
            <ul className="small" style={{ margin: '10px 0 0', paddingLeft: 18, display: 'grid', gap: 6 }}>
              <li>Ver un perfil no comparte nada del visitante.</li>
              <li>No existe “quién ha visto tu perfil”.</li>
              <li>Night nunca enseña tus datos profesionales.</li>
              <li>Sin ubicación GPS: el lugar lo escribes tú.</li>
              <li>Las notas privadas solo las ves tú.</li>
            </ul>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>Bloqueados</h3>
            {blocks.length === 0 ? <p className="small mute" style={{ marginTop: 6 }}>No has bloqueado a nadie. Puedes hacerlo desde cualquier solicitud.</p> : (
              <div className="list" style={{ marginTop: 12 }}>
                {blocks.map((b) => (
                  <div className="li" key={b.id} style={{ cursor: 'default' }}>
                    <Avatar name={b.label || '?'} />
                    <span className="t"><b>{b.label || 'Sin nombre'}</b><span>Bloqueado el {new Date(b.created_at).toLocaleDateString('es-ES', { timeZone: me.timezone })}</span></span>
                    <form action={unblock}><input type="hidden" name="id" value={b.id} /><Submit className="btn sec sm" pendingText="…">Desbloquear</Submit></form>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3>Eliminar cuenta</h3>
            <p className="small mute" style={{ marginTop: 4 }}>Borra tu tarjeta, tu agenda, tus avisos y tus ligas. No se puede deshacer.</p>
            <div style={{ marginTop: 14 }}><DeleteAccountForm /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
