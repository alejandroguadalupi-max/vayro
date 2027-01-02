import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Submit } from '@/components/Submit';
import { Icon } from '@/components/Icon';
import { PushToggle } from '@/components/Push';
import { getHasPassword, getUserEmail, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { signOut } from '../actions';
import { unblock } from './actions';
import { DeleteAccountForm, PasswordForm } from './Forms';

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
    <div className="wrap page" style={{ maxWidth: 620 }}>
      <div className="ph">
        <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
          <Avatar name={me.display_name || me.handle} photoUrl={me.photo_url} size="md" />
          <div><h1 style={{ fontSize: 30 }}>Ajustes</h1><p className="mute">{me.display_name || me.handle}</p></div>
        </div>
        <div className="row">
          <form action={signOut}><Submit className="btn sec" pendingText="Saliendo…">Cerrar sesión</Submit></form>
        </div>
      </div>
      <Link href="/tu" className="set-tu"><Icon name="user" size={18} /><span><b>Tu foto, tu nombre y tu Instagram</b><small>Se cambian en Tú</small></span><Icon name="chev" size={16} /></Link>
      {reset && <p className="notice" style={{ marginBottom: 16 }}>Has entrado con un código. Crea tu contraseña nueva en «Contraseña».</p>}
      <div className="stack">
        <div className="card"><PushToggle /></div>
        <div className="card">
          <h3>Cuenta</h3>
          <p className="small mute" style={{ marginTop: 4 }}>Accedes con <b>{email}</b>.</p>
        </div>
        <div className="card" id="contrasena">
          <h3>Contraseña</h3>
          <p className="small mute" style={{ marginTop: 4, marginBottom: 14 }}>
            {hasPassword ? 'Entras con tu email y tu contraseña. Puedes cambiarla aquí.' : 'Crea una para entrar con email y contraseña, sin esperar el código del correo.'}
          </p>
          <PasswordForm has={hasPassword} />
        </div>
        <div className="card">
          <h3>Bloqueados</h3>
          {blocks.length === 0 ? <p className="small mute" style={{ marginTop: 6 }}>No has bloqueado a nadie. Puedes hacerlo tocando a alguien en la lista de quién va.</p> : (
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
          <p className="small mute" style={{ marginTop: 4 }}>Borra tu perfil, tus planes, tus grupos, tus fotos y tus avisos. No se puede deshacer.</p>
          <div style={{ marginTop: 14 }}><DeleteAccountForm /></div>
        </div>
      </div>
    </div>
  );
}
