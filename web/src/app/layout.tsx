import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import { SITE_URL } from '@/lib/env';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const tight = Inter_Tight({ subsets: ['latin'], variable: '--font-tight', weight: ['500', '600', '700'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'TAP — Your identity. Your connections.', template: '%s · TAP' },
  description: 'Una funda para iPhone y un perfil que compartes con un toque. Y una agenda que recuerda a quién conociste, dónde y de qué hablasteis.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FFFFFF' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${inter.variable} ${tight.variable}`}>
      <body>{children}</body>
    </html>
  );
}
