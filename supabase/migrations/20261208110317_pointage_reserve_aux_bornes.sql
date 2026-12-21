-- Migration 20261208110317 — pointage_reserve_aux_bornes
-- Refuse tout pointage « tablette » qui ne provient pas d'une borne déclarée par les RH (config/bornes).
create or replace function public.check_pointage_borne() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb; old_ids text[]; bornes jsonb;
begin
  if new.collection <> 'pointages' then return new; end if;
  old_ids := case when tg_op = 'UPDATE' then
    coalesce((select array_agg(x->>'id') from jsonb_array_elements(coalesce(old.data->'p','[]'::jsonb)) x), '{}') else '{}' end;
  select coalesce(data->'list','{}'::jsonb) into bornes from public.docs where collection = 'config' and id = 'bornes';
  bornes := coalesce(bornes, '{}'::jsonb);
  for p in select * from jsonb_array_elements(coalesce(new.data->'p','[]'::jsonb)) loop
    if p->>'src' = 'tablette' and not ((p->>'id') = any(old_ids)) then
      if p->>'borne' is null
         or not (bornes ? encode(extensions.digest(p->>'borne','sha256'),'hex'))
         or coalesce((bornes->encode(extensions.digest(p->>'borne','sha256'),'hex')->>'off')::boolean, false) then
        raise exception 'pointage_hors_borne' using hint = 'Le pointage n''est autorisé que depuis une borne de l''entreprise';
      end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists trg_pointage_borne on public.docs;
create trigger trg_pointage_borne before insert or update on public.docs
  for each row when (new.collection = 'pointages') execute function public.check_pointage_borne();
