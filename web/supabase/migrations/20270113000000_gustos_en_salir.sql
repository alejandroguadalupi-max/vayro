-- Vayro: dar ❤️ desde Salir a quien ves con su nombre (no solo a tus contactos).
-- Se puede ejecutar varias veces. Requiere 20270111000000_fiestas_y_chats.sql.

create or replace function public.mark_interest(p_to uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  mutual boolean;
  my_name text;
  their_name text;
  added integer;
begin
  if me is null or p_to is null or p_to = me then
    return false;
  end if;
  -- Puedes darle ❤️ a quien tienes guardado o a quien ves con su nombre en Salir:
  -- va con su nombre al mismo sitio que tú, o es de tu liga y no va en incógnito.
  if not exists (select 1 from public.contacts c where c.owner_id = me and c.linked_profile_id = p_to)
     and not exists (
       select 1 from public.plans t
        where t.profile_id = p_to and t.night between current_date - 1 and current_date + 13
          and ((t.visibility = 'all' and exists (select 1 from public.plans m where m.profile_id = me and m.night = t.night and m.venue_id = t.venue_id))
               or (t.visibility in ('all', 'friends') and public.vy_league_mates(me, p_to))))
  then
    raise exception 'not_connected';
  end if;
  if exists (select 1 from public.blocks b where b.owner_id = p_to and b.blocked_profile_id = me) then
    return false;
  end if;
  if (select count(*) from public.interests i where i.from_id = me and i.created_at > now() - interval '1 day') >= 50 then
    raise exception 'rate_limited';
  end if;

  insert into public.interests (from_id, to_id) values (me, p_to) on conflict do nothing;
  get diagnostics added = row_count;
  mutual := exists (select 1 from public.interests i where i.from_id = p_to and i.to_id = me);
  if added > 0 and mutual then
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into my_name from public.profiles p where p.id = me;
    select coalesce(nullif(split_part(p.display_name, ' ', 1), ''), p.handle) into their_name from public.profiles p where p.id = p_to;
    insert into public.notifications (profile_id, kind, title, body, href)
    values
      (me, 'mutual', their_name || ' y tú os gustáis', 'Es mutuo. Solo lo sabéis vosotros dos.', '/contactos?mutuo=1'),
      (p_to, 'mutual', my_name || ' y tú os gustáis', 'Es mutuo. Solo lo sabéis vosotros dos.', '/contactos?mutuo=1');
  end if;
  return mutual;
end;
$$;

notify pgrst, 'reload schema';
