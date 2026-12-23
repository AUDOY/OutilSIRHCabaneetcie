alter table public.member_invites add column if not exists equipes jsonb;
create or replace function public.apply_member_invite()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare inv record;
begin
  select * into inv from public.member_invites where email = lower(trim(new.email));
  if found then
    insert into public.members (user_id, email, name, level)
    values (new.id, lower(trim(new.email)), inv.name, inv.level)
    on conflict (user_id) do nothing;
    if inv.level = 'interact' and inv.equipes is not null and jsonb_array_length(inv.equipes) > 0 then
      insert into public.docs (collection, id, data, updated_at)
      values ('roles', new.id::text, jsonb_build_object('role','chef','equipes',inv.equipes), now())
      on conflict (collection, id) do update set data = excluded.data, updated_at = now();
    end if;
    delete from public.member_invites where email = inv.email;
  end if;
  return new;
end $function$;