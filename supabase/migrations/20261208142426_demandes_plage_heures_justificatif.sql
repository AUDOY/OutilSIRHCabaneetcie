-- Migration 20261208142426 — demandes_plage_heures_justificatif
-- Demandes d'absence par plage de dates (jours et heures) ou en heures sur une journée,
-- justificatif joint (obligatoire selon le motif, réglable dans RH > Règles).
create or replace function public._justif_requis() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array_agg(x) from public.docs d, jsonb_array_elements_text(d.data->'justifRequis') x
      where d.collection = 'config' and d.id = 'settings' and jsonb_typeof(d.data->'justifRequis') = 'array'),
    array['maladie','at','trajet','at_h','evenementiel','mariage','mariage_enfant','deces_enfant','deces_famille','deuil','paternite','maternite','parental'])
$$;
revoke all on function public._justif_requis() from public, anon, authenticated;

drop function if exists public.emp_demande(text,text,date,date,text);
create or replace function public.emp_demande(p_token text, p_cat text, p_from date, p_to date, p_motif text,
  p_partiel boolean default false, p_hd text default null, p_hf text default null,
  p_jours numeric default null, p_heures numeric default null, p_file jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token); t date := case when p_partiel then p_from else coalesce(p_to, p_from) end; n int; nid text;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if not (p_cat = any(public._motifs_salaries())) then return jsonb_build_object('error','motif'); end if;
  if p_from is null or t < p_from or t - p_from > 366 or p_from < current_date - 62 then return jsonb_build_object('error','dates'); end if;
  if p_partiel and (p_hd is null or p_hf is null or p_hf <= p_hd) then return jsonb_build_object('error','heures'); end if;
  if p_cat = any(public._justif_requis()) and (p_file is null or p_file->>'id' is null) then return jsonb_build_object('error','justificatif'); end if;
  if p_file is not null and not (p_file->>'id' like eid || '/%') then return jsonb_build_object('error','justificatif'); end if;
  select count(*) into n from public.docs where collection = 'demandes' and data->>'emp' = eid and data->>'status' = 'attente';
  if n >= 10 then return jsonb_build_object('error','trop'); end if;
  nid := encode(extensions.gen_random_bytes(9), 'hex');
  insert into public.docs (collection, id, data) values ('demandes', nid, jsonb_strip_nulls(jsonb_build_object(
    'emp', eid, 'cat', p_cat, 'from', to_char(p_from, 'YYYY-MM-DD'), 'to', to_char(t, 'YYYY-MM-DD'),
    'jours', case when p_partiel then 0 else p_jours end, 'heures', p_heures, 'partiel', case when p_partiel then true end,
    'hd', case when p_partiel then p_hd end, 'hf', case when p_partiel then p_hf end, 'file', p_file,
    'motif', left(coalesce(p_motif, ''), 300), 'status', 'attente',
    'at', (extract(epoch from now()) * 1000)::bigint, 'src', 'mobile')));
  return jsonb_build_object('ok', true, 'id', nid);
end $$;
revoke all on function public.emp_demande(text,text,date,date,text,boolean,text,text,numeric,numeric,jsonb) from public;
grant execute on function public.emp_demande(text,text,date,date,text,boolean,text,text,numeric,numeric,jsonb) to anon, authenticated;

create or replace function public.emp_demande_justif(p_token text, p_id text, p_file jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare eid text := public._emp_from_token(p_token);
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if p_file is null or not (p_file->>'id' like eid || '/%') then return jsonb_build_object('error','justificatif'); end if;
  update public.docs set data = data || jsonb_build_object('file', p_file), updated_at = now()
   where collection = 'demandes' and id = p_id and data->>'emp' = eid and data->>'status' in ('attente','acceptee');
  return jsonb_build_object('ok', found);
end $$;
revoke all on function public.emp_demande_justif(text,text,jsonb) from public;
grant execute on function public.emp_demande_justif(text,text,jsonb) to anon, authenticated;
-- emp_me : voir la base, version complète dans le projet (ajoute justifRequis, seuilHN et heuresContrat aux données renvoyées).
