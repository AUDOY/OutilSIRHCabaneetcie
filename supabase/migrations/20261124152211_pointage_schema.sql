-- Migration 20261124152211 — pointage_schema
-- Base utilisée par index.html : comptes (members), documents JSON (docs), verrous d'édition (leases),
-- invitations, stockage des justificatifs.

create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email   text not null,
  name    text,
  level   text not null check (level in ('admin','interact','read')),
  created_at timestamptz not null default now()
);
create table if not exists public.docs (
  collection text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index if not exists docs_month on public.docs ((data->>'month')) where collection = 'pointages';
create index if not exists docs_emp   on public.docs ((data->>'emp'))   where collection = 'pointages';
create index if not exists docs_week  on public.docs ((data->>'week'))  where collection = 'plannings';
create table if not exists public.leases (
  collection text not null,
  id         text not null,
  holder     text not null,
  expires_at timestamptz not null,
  primary key (collection, id)
);

create or replace function public.my_level() returns text
language sql stable security definer set search_path = public as $$
  select level from public.members where user_id = auth.uid()
$$;

create or replace function public.jsonb_deep_merge(a jsonb, b jsonb) returns jsonb
language sql immutable as $$
  select case
    when jsonb_typeof(a) = 'object' and jsonb_typeof(b) = 'object' then
      (select coalesce(jsonb_object_agg(k,
         case when a ? k and b ? k then public.jsonb_deep_merge(a->k, b->k)
              when b ? k then b->k else a->k end), '{}'::jsonb)
       from (select jsonb_object_keys(a) as k union select jsonb_object_keys(b)) s)
    else b end
$$;

create or replace function public.doc_update(p_collection text, p_id text, p_patch jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare r jsonb;
begin
  update public.docs set data = public.jsonb_deep_merge(data, p_patch), updated_at = now()
   where collection = p_collection and id = p_id
   returning data into r;
  if not found then raise exception 'not_found'; end if;
  return r;
end $$;

create or replace function public.doc_acquire(p_collection text, p_id text, p_holder text, p_ttl_ms int) returns boolean
language plpgsql security invoker set search_path = public as $$
begin
  insert into public.leases (collection, id, holder, expires_at)
  values (p_collection, p_id, p_holder, now() + make_interval(secs => p_ttl_ms / 1000.0))
  on conflict (collection, id) do update
     set holder = excluded.holder, expires_at = excluded.expires_at
   where public.leases.expires_at < now() or public.leases.holder = excluded.holder;
  return found;
end $$;

create or replace function public.add_member(p_email text, p_name text, p_level text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if public.my_level() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if p_level not in ('admin','interact','read') then raise exception 'bad_level'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'user_not_found'; end if;
  insert into public.members (user_id, email, name, level)
  values (uid, lower(trim(p_email)), nullif(trim(p_name), ''), p_level)
  on conflict (user_id) do update set name = excluded.name, level = excluded.level;
  return uid;
end $$;

alter table public.members enable row level security;
alter table public.docs    enable row level security;
alter table public.leases  enable row level security;

drop policy if exists members_read  on public.members;
drop policy if exists members_admin_upd on public.members;
drop policy if exists members_admin_del on public.members;
create policy members_read      on public.members for select to authenticated using (public.my_level() is not null);
create policy members_admin_upd on public.members for update to authenticated using (public.my_level() = 'admin') with check (public.my_level() = 'admin');
create policy members_admin_del on public.members for delete to authenticated using (public.my_level() = 'admin' and user_id <> auth.uid());

drop policy if exists docs_read   on public.docs;
drop policy if exists docs_admin  on public.docs;
drop policy if exists docs_saisie_ins on public.docs;
drop policy if exists docs_saisie_upd on public.docs;
create policy docs_read  on public.docs for select to authenticated using (public.my_level() is not null);
create policy docs_admin on public.docs for all    to authenticated using (public.my_level() = 'admin') with check (public.my_level() = 'admin');
create policy docs_saisie_ins on public.docs for insert to authenticated
  with check (public.my_level() = 'interact' and collection in ('pointages','validations','plannings'));
create policy docs_saisie_upd on public.docs for update to authenticated
  using (public.my_level() = 'interact' and collection in ('pointages','validations','plannings'))
  with check (public.my_level() = 'interact' and collection in ('pointages','validations','plannings'));

drop policy if exists leases_rw on public.leases;
create policy leases_rw on public.leases for all to authenticated
  using (public.my_level() in ('admin','interact')) with check (public.my_level() in ('admin','interact'));

grant execute on function public.doc_update(text,text,jsonb)       to authenticated;
grant execute on function public.doc_acquire(text,text,text,int)   to authenticated;
grant execute on function public.add_member(text,text,text)        to authenticated;
grant execute on function public.my_level()                        to authenticated;

alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('justificatifs', 'justificatifs', false, 20971520,
        array['image/jpeg','image/png','image/gif','image/webp','application/pdf','text/plain'])
on conflict (id) do nothing;

drop policy if exists justif_read   on storage.objects;
drop policy if exists justif_insert on storage.objects;
create policy justif_read   on storage.objects for select to authenticated
  using (bucket_id = 'justificatifs' and public.my_level() is not null);
create policy justif_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'justificatifs' and public.my_level() in ('admin','interact'));

-- Accès accordé automatiquement à la création d'un compte (invitation en attente)
create table if not exists public.member_invites (
  email text primary key,
  name  text,
  level text not null check (level in ('admin','interact','read')),
  created_at timestamptz not null default now()
);
alter table public.member_invites enable row level security;
drop policy if exists invites_admin on public.member_invites;
create policy invites_admin on public.member_invites for all to authenticated
  using (public.my_level() = 'admin') with check (public.my_level() = 'admin');

create or replace function public.apply_member_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv record;
begin
  select * into inv from public.member_invites where email = lower(trim(new.email));
  if found then
    insert into public.members (user_id, email, name, level)
    values (new.id, lower(trim(new.email)), inv.name, inv.level)
    on conflict (user_id) do nothing;
    delete from public.member_invites where email = inv.email;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_member_invite on auth.users;
create trigger on_auth_user_member_invite after insert on auth.users
  for each row execute function public.apply_member_invite();

-- Premier administrateur : à adapter si vous réinstallez l'outil ailleurs
insert into public.member_invites (email, name, level)
values ('adele.audoy@cabaneetcie.fr', 'Adèle AUDOY', 'admin')
on conflict (email) do update set level = 'admin', name = excluded.name;
