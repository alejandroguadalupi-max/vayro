import type { Metadata } from 'next';
import { requireProfile } from '@/lib/dal';
import { activeView } from '@/lib/profile';
import { ProfileEditor } from './ProfileEditor';

export const metadata: Metadata = { title: 'Tu perfil' };

export default async function EditorPage() {
  const me = await requireProfile('/editor');
  return <ProfileEditor profile={me} initialView={activeView(me)} />;
}
