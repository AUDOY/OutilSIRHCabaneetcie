-- Migration 20261208132115 — dossiers_salaries
-- Dossiers salariés (identité, contrat, NIR, IBAN, documents) réservés aux RH ; lecture par le salarié de son propre dossier.
create table if not exists public.dossiers (
  emp_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.dossiers enable row level security;
drop policy if exists dossiers_rh on public.dossiers;
create policy dossiers_rh on public.dossiers for all to authenticated
  using (public.my_level() = 'admin') with check (public.my_level() = 'admin');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dossiers', 'dossiers', false, 20971520,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
drop policy if exists dossiers_files_rh on storage.objects;
create policy dossiers_files_rh on storage.objects for all to authenticated
  using (bucket_id = 'dossiers' and public.my_level() = 'admin')
  with check (bucket_id = 'dossiers' and public.my_level() = 'admin');

create or replace function public.emp_dossier(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token); d jsonb;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  select data into d from public.dossiers where emp_id = eid;
  return jsonb_build_object('dossier', coalesce(d, '{}'::jsonb));
end $$;
revoke all on function public.emp_dossier(text) from public;
grant execute on function public.emp_dossier(text) to anon, authenticated;

create or replace function public.emp_from_token_srv(p_token text) returns text
language sql stable security definer set search_path = public as $$ select public._emp_from_token(p_token) $$;
revoke all on function public.emp_from_token_srv(text) from public, anon, authenticated;
grant execute on function public.emp_from_token_srv(text) to service_role;
