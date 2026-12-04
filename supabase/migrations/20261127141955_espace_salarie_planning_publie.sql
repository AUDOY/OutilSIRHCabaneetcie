-- Migration 20261127141955 — espace_salarie_planning_publie
-- Le salarié ne voit que la version publiée de son planning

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
    'plannings', coalesce((select jsonb_agg(jsonb_build_object('week', data->>'week', 'status', 'publie', 'cells', src->eid))
                             from (select data, case when jsonb_typeof(data->'pub') = 'object' then data->'pub'
                                                     when data->>'status' = 'publie' and not (data ? 'pub') then data->'cells' end as src
                                     from public.docs where collection = 'plannings' and data->>'week' >= since) q
                            where src ? eid), '[]'::jsonb)
  );
end $$;
