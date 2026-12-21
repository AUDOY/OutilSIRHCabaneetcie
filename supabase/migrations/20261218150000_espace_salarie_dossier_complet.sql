-- Espace salarié : dossier complet (identité, contrat, bulletins, justificatifs) et changements de données validés par les RH.
create table if not exists public.dossier_maj (
  id uuid primary key default gen_random_uuid(),
  emp_id text not null,
  data jsonb not null,
  file jsonb,
  status text not null default 'attente',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  comment text
);
alter table public.dossier_maj enable row level security;
drop policy if exists dossier_maj_rh on public.dossier_maj;
create policy dossier_maj_rh on public.dossier_maj for all using (public.my_level() = 'admin') with check (public.my_level() = 'admin');
create index if not exists dossier_maj_emp on public.dossier_maj(emp_id, created_at desc);

create or replace function public.emp_maj(p_token text, p_data jsonb, p_file jsonb default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token); k text; v text; clean jsonb := '{}'::jsonb;
  allowed text[] := array['nomUsage','adresse','cp','ville','tel','email','urgence','iban','bic'];
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then return jsonb_build_object('error','donnees'); end if;
  for k, v in select key, value from jsonb_each_text(p_data) loop
    if k = any(allowed) then clean := clean || jsonb_build_object(k, left(trim(coalesce(v,'')), 200)); end if;
  end loop;
  if clean = '{}'::jsonb then return jsonb_build_object('error','vide'); end if;
  if clean ? 'iban' and clean->>'iban' <> '' and upper(replace(clean->>'iban',' ','')) !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' then return jsonb_build_object('error','iban'); end if;
  if p_file is null or p_file->>'id' is null or not (p_file->>'id' like eid || '/%') then return jsonb_build_object('error','justificatif'); end if;
  update public.dossier_maj set status = 'remplacee', decided_at = now() where emp_id = eid and status = 'attente';
  insert into public.dossier_maj (emp_id, data, file) values (eid, clean, p_file);
  return jsonb_build_object('ok', true);
end $function$;

create or replace function public.emp_dossier(p_token text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token); d jsonb;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  select data into d from public.dossiers where emp_id = eid;
  return jsonb_build_object(
    'dossier', coalesce(d, '{}'::jsonb),
    'fiche', (select jsonb_build_object('matricule', data->>'matricule', 'nom', data->>'nom', 'prenom', data->>'prenom', 'naissance', data->>'naissance',
                     'entree', data->>'entree', 'equipe', data->>'equipe', 'regime', data->>'regime', 'heuresContrat', data->'heuresContrat')
                from public.docs where collection = 'employees' and id = eid),
    'justifs', coalesce((select jsonb_agg(j order by j->>'k' desc) from (
        select jsonb_build_object('k', data->>'from', 'cat', data->>'cat', 'from', data->>'from', 'to', data->>'to', 'file', data->'file') j
          from public.docs where collection = 'demandes' and data->>'emp' = eid and data->'file'->>'id' is not null and data->>'status' <> 'annulee'
        union all
        select jsonb_build_object('k', to_char(to_timestamp((p->>'ts')::bigint / 1000.0) at time zone 'Europe/Paris', 'YYYY-MM-DD'), 'cat', p->>'cat',
               'from', to_char(to_timestamp((p->>'ts')::bigint / 1000.0) at time zone 'Europe/Paris', 'YYYY-MM-DD'), 'file', p->'file')
          from public.docs dd, jsonb_array_elements(coalesce(dd.data->'p','[]'::jsonb)) p
         where dd.collection = 'pointages' and dd.data->>'emp' = eid and p->>'t' = 'abs' and p->'file'->>'id' is not null
           and (p->'x' is null or p->'x' = 'null'::jsonb)) q), '[]'::jsonb),
    'majs', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'status', status, 'keys', (select jsonb_agg(key) from jsonb_object_keys(data) key),
                        'comment', comment, 'decided_at', decided_at) order by created_at desc)
                        from (select * from public.dossier_maj where emp_id = eid and status <> 'remplacee' order by created_at desc limit 5) m), '[]'::jsonb));
end $function$;

create or replace function public.emp_justif_ok(p_emp text, p_path text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select exists (select 1 from public.docs where collection = 'demandes' and data->>'emp' = p_emp and data->'file'->>'id' = p_path)
      or exists (select 1 from public.docs d, jsonb_array_elements(coalesce(d.data->'p','[]'::jsonb)) p
                  where d.collection = 'pointages' and d.data->>'emp' = p_emp and p->'file'->>'id' = p_path)
      or exists (select 1 from public.dossier_maj where emp_id = p_emp and file->>'id' = p_path)
$function$;

revoke all on function public.emp_maj(text, jsonb, jsonb) from public;
grant execute on function public.emp_maj(text, jsonb, jsonb) to anon, authenticated;
revoke all on function public.emp_justif_ok(text, text) from public, anon, authenticated;
grant execute on function public.emp_justif_ok(text, text) to service_role;
