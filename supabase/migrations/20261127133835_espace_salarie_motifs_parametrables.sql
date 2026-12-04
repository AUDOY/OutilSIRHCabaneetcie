-- Migration 20261127133835 — espace_salarie_motifs_parametrables
-- Les motifs d'absence proposés aux salariés se règlent dans config/settings (motifsSalaries)

create or replace function public._motifs_salaries() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array_agg(x) from public.docs d, jsonb_array_elements_text(d.data->'motifsSalaries') x
      where d.collection = 'config' and d.id = 'settings' and jsonb_typeof(d.data->'motifsSalaries') = 'array'),
    array['cp','rtt','css','evenementiel','enfant_malade','aaj_ss','aa_ss'])
$$;
revoke all on function public._motifs_salaries() from public, anon, authenticated;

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
                   from public.docs where collection = 'config' and id = 'settings') || jsonb_build_object('motifsSalaries', to_jsonb(public._motifs_salaries())),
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
  if not (p_cat = any(public._motifs_salaries())) then return jsonb_build_object('error','motif'); end if;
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
