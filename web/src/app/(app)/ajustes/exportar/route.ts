import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Portabilidad (RGPD art. 20): todo lo que es tuyo, en JSON. */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return new NextResponse('Inicia sesión', { status: 401 });
  const [profile, contacts, devices, requests, blocks, leagues] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('contacts').select('*'),
    supabase.from('devices').select('code,status,model,skin,activated_at'),
    supabase.from('exchange_requests').select('kind,view,name,instagram,phone,message,via,created_at'),
    supabase.from('blocks').select('label,created_at'),
    supabase.from('league_members').select('joined_at, leagues(name,code)'),
  ]);
  const body = JSON.stringify(
    { exportado: new Date().toISOString(), email: claims?.claims?.email, perfil: profile.data, contactos: contacts.data, fundas: devices.data, solicitudes_recibidas: requests.data, bloqueos: blocks.data, ligas: leagues.data },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="vayro-mis-datos.json"', 'Cache-Control': 'private, no-store' },
  });
}
