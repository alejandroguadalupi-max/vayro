import type { Metadata, Viewport } from 'next';
import { Caveat, Fredoka, Inter, Inter_Tight, Playfair_Display, Space_Mono } from 'next/font/google';
import { SITE_URL } from '@/lib/env';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const tight = Inter_Tight({ subsets: ['latin'], variable: '--font-tight', weight: ['500', '600', '700'], display: 'swap' });
// Letras de la tarjeta: no se precargan; el navegador solo las descarga si una tarjeta las usa.
const serif = Playfair_Display({ subsets: ['latin'], variable: '--f-serif', weight: ['600', '700'], style: ['italic'], display: 'swap', preload: false });
const round = Fredoka({ subsets: ['latin'], variable: '--f-round', weight: ['600'], display: 'swap', preload: false });
const mono = Space_Mono({ subsets: ['latin'], variable: '--f-mono', weight: ['700'], display: 'swap', preload: false });
const hand = Caveat({ subsets: ['latin'], variable: '--f-hand', weight: ['700'], display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Vayro — La funda que se presenta por ti', template: '%s · Vayro' },
  description: 'Una funda para el móvil con chip NFC: acerca otro móvil y ya tienen tu contacto. Y una agenda que recuerda a quién conociste, dónde y cuándo.',
  appleWebApp: { capable: true, title: 'Vayro', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F6F9' },
    { media: '(prefers-color-scheme: dark)', color: '#07070C' },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${inter.variable} ${tight.variable} ${serif.variable} ${round.variable} ${mono.variable} ${hand.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
