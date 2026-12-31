'use server';

import { revalidatePath } from 'next/cache';
import { requireProfile } from '@/lib/dal';
import { createClient } from '@/lib/supabase/server';

export async function clearRead() {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from('notifications').delete().not('read_at', 'is', null);
  revalidatePath('/avisos');
}
