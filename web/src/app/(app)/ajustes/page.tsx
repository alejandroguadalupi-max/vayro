import type { Metadata } from 'next';
import { Avatar } from '@/components/Avatar';
import { Submit } from '@/components/Submit';
import { PauseToggle } from '@/components/PauseToggle';
import { ThemePicker } from '@/components/ThemeToggle';
import { getUserEmail, requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';
import { SITE_HOST } from '@/lib/env';
import { signOut } from '../actions';
import { setDeviceStatus, unblock } from './actions';
import { ClaimForm, DeleteAccountForm, HandleForm, PrivacyForm } from './Forms';

export const metadata: Metadata = { title: 'Ajustes' };

type Device = { id: string; code: string; status: 'active' | 'disabled'; model: string; skin: string; activated_at: string };
type Block = { id: string; label: string; created_at: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ activar?: string }> }) {
  const sp = await searchParams;
  const me = await requireProfile(sp.activar ? `/ajustes?activar=${encodeURIComponent(sp.activar)}` : '/ajustes');
  const email = await getUserEmail();
  const supabase = await createClient();
  const [{ data: devs }, { data: blks }] = await Promise.all([
    supabase.from('devices').select('id,code,status,model,skin,activated_at').order('activated_at'),
    supabase.from('blocks').select('id,label,created_at').order('created_at', { ascending: false }),
  ]);
  const devices = (devs ?? []) as Device[];
  const blocks = (blks ?? []) as Block[];
  const activateCode = (sp.activar ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

  return (
    <div className="wrap page">
      <div className="ph">
        <div><h1>Ajustes</h1><p>Cuenta, fundas, privacidad y tus datos.</p></div>
        <form action={signOut}><Submit className="btn sec" pendingText="Saliendo…">Cerrar sesión</Submit></form>
      </div>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <div className="card">
            <h3>Apariencia</h3>
            <p className="mute small" style={{ marginTop: 4, marginBottom: 14 }}>En automático sigue el modo de tu móvil.</p>
            <ThemePicker />
          </div>
          <div className="card">
            <h3>Cuenta</h3>
            <p className="small mute" style={{ marginTop: 4 }}>Accedes con <b>{email}</b>.</p>
            <div style={{ marginTop: 14 }}><HandleForm current={me.handle} siteHost={SITE_HOST} /></div>
          </div>
          <div id="pausa">
            <PauseToggle paused={me.paused} />
            <p className="small mute" style={{ marginTop: 8 }}>La pausa afecta a todo a la vez: funda, QR y enlace. Si solo has perdido la funda, desactívala abajo y tu QR seguirá funcionando.</p>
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
              <li>Night oculta apellido, ciudad, datos profesionales y contacto.</li>
              <li>Sin ubicación GPS: el lugar lo escribes tú.</li>
              <li>Las notas privadas solo las ves tú.</li>
            </ul>
          </div>
        </div>

        <div className="stack">
          <div className="card" id="fundas">
            <h3>Tus fundas</h3>
            {devices.length === 0 && <p className="small mute" style={{ marginTop: 6 }}>Aún no has activado ninguna funda. Tu perfil funciona igual con el QR.</p>}
            {devices.map((d) => (
              <div className="card flat" key={d.id} style={{ marginTop: 12, padding: 14 }}>
                <div className="row between"><b>{d.model}</b><span className={`tag ${d.status === 'active' ? 'ok' : 'bad'}`}>{d.status === 'active' ? 'Activa' : 'Desactivada'}</span></div>
                <p className="small mute" style={{ marginTop: 4 }}>{d.skin && `Skin ${d.skin} · `}Chip: <b>/c/{d.code}</b> · bloqueado contra escritura</p>
                <form action={setDeviceStatus} style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="status" value={d.status === 'active' ? 'disabled' : 'active'} />
                  <Submit className={`btn ${d.status === 'active' ? 'sec' : ''} sm`} pendingText="…">{d.status === 'active' ? 'Desactivar (la he perdido)' : 'Reactivar'}</Submit>
                </form>
              </div>
            ))}
            <p className="sec-t">Activar una funda nueva</p>
            <ClaimForm code={activateCode} />
          </div>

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
            <p className="small mute" style={{ marginTop: 4 }}>Borra tu tarjeta, tu agenda y tus ligas. Tus fundas quedan desactivadas.</p>
            <div style={{ marginTop: 14 }}><DeleteAccountForm /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
