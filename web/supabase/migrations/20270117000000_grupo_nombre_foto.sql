-- Vayro · tu grupo: cambiar el nombre y ponerle foto. Cualquier miembro puede (como en WhatsApp).
-- Ejecutar DESPUÉS de 20270116000000_grupo_mvp_resumen.sql. Es idempotente.

alter table public.leagues add column if not exists photo_url text
  check (photo_url is null or (char_length(photo_url) <= 400 and photo_url like 'https://%'));

create or replace function public.update_league(p_league uuid, p_name text, p_photo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  n text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null or not exists (select 1 from public.league_members where league_id = p_league and profile_id = auth.uid()) then
    return 'invalid';
  end if;
  if char_length(n) < 1 or char_length(n) > 40 then
    return 'name';
  end if;
  if p_photo is not null and (char_length(p_photo) > 400 or p_photo not like 'https://%') then
    return 'photo';
  end if;
  update public.leagues set name = n, photo_url = p_photo where id = p_league;
  return 'ok';
end;
$$;

revoke execute on function public.update_league(uuid, text, text) from public, anon;
grant execute on function public.update_league(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
