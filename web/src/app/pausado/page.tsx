import type { Metadata } from 'next';
import { PausedCard } from '@/components/PausedCard';

export const metadata: Metadata = { title: 'Vayro en pausa', robots: { index: false } };

export default function PausedPage() {
  return <PausedCard />;
}
