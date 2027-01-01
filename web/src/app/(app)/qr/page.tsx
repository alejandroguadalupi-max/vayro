import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { requireProfile } from '@/lib/dal';
import { SITE_HOST, SITE_URL } from '@/lib/env';
import { activeView, taglineFor } from '@/lib/profile';
import { asStyle } from '@/lib/cardstyle';
import { CardTools } from './CardTools';
import { PassStudio } from './PassStudio';

export const metadata: Metadata = { title: 'Mi tarjeta' };

export default async function MyCardPage() {
  const me = await requireProfile('/qr');
  const view = activeView(me);
  const name = me.display_name || `@${me.handle}`;
  const tagline = taglineFor(me, view) ?? '';
  const qrSvg = await QRCode.toString(`${SITE_URL}/q/${me.handle}`, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#000000', light: '#ffffff' } });
  return (
    <div className="wrap page passpage">
      <PassStudio
        name={name}
        photo={me.photo_url}
        tagline={tagline}
        handleUrl={`${SITE_HOST}/@${me.handle}`}
        qrSvg={qrSvg}
        initial={me.pass_style}
        fallbackTheme={asStyle(me.card_style).theme}
        paused={!!me.paused}
      />
      <CardTools />
    </div>
  );
}
