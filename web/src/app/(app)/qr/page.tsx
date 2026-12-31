import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { QR } from '@/components/QR';
import { TiltCard } from '@/components/TiltCard';
import { requireProfile } from '@/lib/dal';
import { SITE_HOST, SITE_URL } from '@/lib/env';
import { activeView, taglineFor, VIEW_LABEL } from '@/lib/profile';
import { CardTools } from './CardTools';
import { LogoMark } from '@/components/Logo';
import { asStyle, themeOf } from '@/lib/cardstyle';

export const metadata: Metadata = { title: 'Mi tarjeta' };

const Contactless = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <path d="M8.5 8.5a5 5 0 010 7" />
    <path d="M12 6a8.5 8.5 0 010 12" />
    <path d="M15.5 3.5a12 12 0 010 17" />
  </svg>
);

export default async function MyCardPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  const name = me.display_name || `@${me.handle}`;
  const tagline = taglineFor(me, view);
  const qrUrl = `${SITE_URL}/q/${me.handle}`;
  const st = asStyle(me.card_style);
  const th = themeOf(st.theme);
  const vars = { ['--ca' as string]: th.a, ['--cb' as string]: th.b, ['--vbg' as string]: th.bg };
  return (
    <div className="wrap page passpage">
      <TiltCard className={`pass big ${view} vc`} label="Tu tarjeta" style={vars} data={{ theme: st.theme, pattern: st.pattern, font: st.font }}>
        <span className="vc-aura" aria-hidden />
        <span className="vc-pat" aria-hidden />
        {st.sticker && <span className="vc-sticker" aria-hidden>{st.sticker}</span>}
        <span className="pass-shine" aria-hidden />
        <header className="pass-top">
          <LogoMark size={16} />
          {view !== 'night' && <span className="pass-mode"><Icon name="brief" />{VIEW_LABEL[view]}</span>}
        </header>
        <div className="pass-id">
          <span className="vc-ring"><Avatar name={name} photoUrl={me.photo_url} size="md" /></span>
          <div style={{ minWidth: 0 }}>
            <h1 className="pass-name">{name}</h1>
            {tagline && <p className="pass-tl">{tagline}</p>}
          </div>
          <span className="pass-nfc"><Contactless /></span>
        </div>
        <div className="pass-qr">
          <QR value={qrUrl} label="Tu código QR" />
        </div>
        <footer className="pass-foot">
          <span>{SITE_HOST}/@{me.handle}</span>
          <span>Toca o escanea</span>
        </footer>
      </TiltCard>
      {me.paused && <p className="notice warn" style={{ marginTop: 16 }}>Tu Vayro está en pausa: quien escanee esto solo verá un aviso. <Link href="/ajustes#pausa">Reactivar</Link></p>}
      <div className="row" style={{ justifyContent: 'center', marginTop: 16, gap: 8 }}>
        <Link className="btn sec" href="/escanear"><Icon name="scan" />Escanear la suya</Link>
        <Link className="btn ghost" href="/editor"><Icon name="edit" />Personalizar</Link>
      </div>
      <CardTools />
    </div>
  );
}
