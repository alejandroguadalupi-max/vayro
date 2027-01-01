import 'server-only';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';

/** Cookie con el código del RRPP por el que entró alguien (30 días). */
export const RP_COOKIE = 'vy_rp';
export const RP_CODE = /^[A-Z0-9]{3,12}$/;

/** Un RRPP activo por su código. */
export async function promoterByCode(code: string): Promise<{ id: string } | null> {
  if (!RP_CODE.test(code)) return null;
  const { data } = await createAdminClient().from('promoters').select('id').eq('code', code).eq('active', true).maybeSingle();
  return (data as { id: string } | null) ?? null;
}

/**
 * Si alguien llegó por el enlace de un RRPP y aún no está ligado a ninguno, se liga ahora.
 * El primero manda. Nunca rompe la página si falla.
 */
export async function claimReferral(profileId: string): Promise<void> {
  try {
    const code = (await cookies()).get(RP_COOKIE)?.value?.toUpperCase() ?? '';
    const p = await promoterByCode(code);
    if (!p) return;
    await createAdminClient().from('referrals').upsert({ profile_id: profileId, promoter_id: p.id }, { onConflict: 'profile_id', ignoreDuplicates: true });
  } catch {}
}
