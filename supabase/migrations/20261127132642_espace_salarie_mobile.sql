-- Migration 20261127132642 — espace_salarie_mobile
-- Connexion des salariés par matricule + code à 6 chiffres, sessions, consultation et demandes depuis le téléphone

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.emp_sessions (
  token_hash text primary key,
  emp_id     text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists public.emp_login_guard (
  matricule    text primary key,
  fails        int not null default 0,
  locked_until timestamptz
);
alter table public.emp_sessions    enable row level security;
alter table public.emp_login_guard enable row level security;

create or replace function public._emp_from_token(p_token text) returns text
language sql stable security definer set search_path = public as $$
  select emp_id from public.emp_sessions
   where token_hash = encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex') and expires_at > now()
$$;
revoke all on function public._emp_from_token(text) from public, anon, authenticated;

create or replace function public.emp_login(p_matricule text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g record; e record; n int; tok text; m text := trim(coalesce(p_matricule,''));
begin
  if m = '' or coalesce(p_code,'') !~ '^[0-9]{6}$' then return jsonb_build_object('error','bad_credentials'); end if;
  select * into g from public.emp_login_guard where matricule = m;
  if found and g.locked_until is not null and g.locked_until > now() then return jsonb_build_object('error','locked'); end if;
  select id, data into e from public.docs
   where collection = 'employees' and data->>'matricule' = m
     and coalesce((data->>'actif')::boolean, true)
     and data->>'pinHash' = encode(extensions.digest('fungy-pointage:' || p_code, 'sha256'), 'hex')
   limit 1;
  if not found then
    insert into public.emp_login_guard (matricule, fails) values (m, 0) on conflict (matricule) do nothing;
    update public.emp_login_guard set fails = fails + 1 where matricule = m returning fails into n;
    if n >= 5 then update public.emp_login_guard set fails = 0, locked_until = now() + interval '15 minutes' where matricule = m; end if;
    return jsonb_build_object('error','bad_credentials');
  end if;
  delete from public.emp_login_guard where matricule = m;
  delete from public.emp_sessions where expires_at < now();
  tok := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.emp_sessions (token_hash, emp_id, expires_at)
  values (encode(extensions.digest(tok, 'sha256'), 'hex'), e.id, now() + interval '60 days');
  return jsonb_build_object('token', tok, 'prenom', e.data->>'prenom', 'nom', e.data->>'nom');
end $$;

create or replace function public.emp_me(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token); since text := to_char(now() - interval '14 months', 'YYYY-MM-DD');
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  return jsonb_build_object(
    'emp', (select jsonb_build_object('id', id, 'prenom', data->>'prenom', 'nom', data->>'nom', 'equipe', data->>'equipe',
                   'regime', data->>'regime', 'entree', data->>'entree', 'cp', data->'cp')
              from public.docs where collection = 'employees' and id = eid),
    'settings', (select jsonb_build_object('cpMode', data->>'cpMode', 'debutCP', data->>'debutCP')
                   from public.docs where collection = 'config' and id = 'settings'),
    'demandes', coalesce((select jsonb_agg(jsonb_build_object('id', id) || (data - 'by') order by data->>'from' desc)
                            from public.docs where collection = 'demandes' and data->>'emp' = eid), '[]'::jsonb),
    'absences', coalesce((select jsonb_agg(jsonb_build_object('ts', (p->>'ts')::bigint, 'cat', p->>'cat', 'h', p->'heures'))
                            from public.docs d, jsonb_array_elements(coalesce(d.data->'p','[]'::jsonb)) p
                           where d.collection = 'pointages' and d.data->>'emp' = eid
                             and d.data->>'month' >= left(since, 7) and p->>'t' = 'abs'
                             and (p->'x' is null or p->'x' = 'null'::jsonb)), '[]'::jsonb),
    'plannings', coalesce((select jsonb_agg(jsonb_build_object('week', data->>'week', 'status', data->>'status', 'cells', data->'cells'->eid))
                             from public.docs where collection = 'plannings' and data->>'week' >= since and (data->'cells') ? eid), '[]'::jsonb)
  );
end $$;

create or replace function public.emp_demande(p_token text, p_cat text, p_from date, p_to date, p_motif text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token); t date := coalesce(p_to, p_from); n int; nid text;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if p_cat not in ('cp','rtt','css','evenementiel','enfant_malade','aaj_ss','aa_ss') then return jsonb_build_object('error','motif'); end if;
  if p_from is null or t < p_from or t - p_from > 62 or p_from < current_date - 31 then return jsonb_build_object('error','dates'); end if;
  select count(*) into n from public.docs where collection = 'demandes' and data->>'emp' = eid and data->>'status' = 'attente';
  if n >= 10 then return jsonb_build_object('error','trop'); end if;
  nid := encode(extensions.gen_random_bytes(9), 'hex');
  insert into public.docs (collection, id, data) values ('demandes', nid, jsonb_build_object(
    'emp', eid, 'cat', p_cat, 'from', to_char(p_from, 'YYYY-MM-DD'), 'to', to_char(t, 'YYYY-MM-DD'), 'heures', null,
    'motif', left(coalesce(p_motif, ''), 300), 'status', 'attente', 'by', null,
    'at', (extract(epoch from now()) * 1000)::bigint, 'src', 'mobile'));
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

create or replace function public.emp_annuler(p_token text, p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token);
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  update public.docs set data = data || jsonb_build_object('status','annulee','annulation',
      jsonb_build_object('by', null, 'at', (extract(epoch from now()) * 1000)::bigint, 'src', 'mobile')), updated_at = now()
   where collection = 'demandes' and id = p_id and data->>'emp' = eid and data->>'status' = 'attente';
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.emp_logout(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from public.emp_sessions where token_hash = encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex')
$$;

revoke all on function public.emp_login(text,text) from public;
revoke all on function public.emp_me(text) from public;
revoke all on function public.emp_demande(text,text,date,date,text) from public;
revoke all on function public.emp_annuler(text,text) from public;
revoke all on function public.emp_logout(text) from public;
grant execute on function public.emp_login(text,text) to anon, authenticated;
grant execute on function public.emp_me(text) to anon, authenticated;
grant execute on function public.emp_demande(text,text,date,date,text) to anon, authenticated;
grant execute on function public.emp_annuler(text,text) to anon, authenticated;
grant execute on function public.emp_logout(text) to anon, authenticated;
