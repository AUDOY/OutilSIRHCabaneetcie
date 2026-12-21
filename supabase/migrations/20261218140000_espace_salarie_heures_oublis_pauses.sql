-- Espace salarié : « Mes heures », signalement d'oubli de pointage, avis au salarié.
-- 1. Les comptes « Saisie » (tablette, chefs) peuvent créer et annoter les signalements d'oubli.
drop policy if exists docs_saisie_ins on public.docs;
drop policy if exists docs_saisie_upd on public.docs;
create policy docs_saisie_ins on public.docs for insert
  with check (public.my_level() = 'interact' and collection = any (array['pointages','validations','plannings','demandes','corrections']));
create policy docs_saisie_upd on public.docs for update
  using (public.my_level() = 'interact' and collection = any (array['pointages','validations','plannings','demandes','corrections']))
  with check (public.my_level() = 'interact' and collection = any (array['pointages','validations','plannings','demandes','corrections']));

-- 2. emp_me : ajoute les signalements d'oubli et les réglages utiles au décompte des heures.
create or replace function public.emp_me(p_token text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token); since text := to_char(now() - interval '14 months', 'YYYY-MM-DD');
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  return jsonb_build_object(
    'emp', (select jsonb_build_object('id', id, 'prenom', data->>'prenom', 'nom', data->>'nom', 'equipe', data->>'equipe',
                   'regime', data->>'regime', 'heuresContrat', data->'heuresContrat', 'entree', data->>'entree', 'cp', data->'cp')
              from public.docs where collection = 'employees' and id = eid),
    'settings', (select jsonb_build_object('cpMode', data->>'cpMode', 'debutCP', data->>'debutCP', 'seuilHN', data->'seuilHN',
                        'toleranceZero', data->'toleranceZero', 'embaucheFenetreH', data->'embaucheFenetreH', 'pauseDeduire', data->'pauseDeduire',
                        'corrDelaiH', data->'corrDelaiH', 'oubliSortieH', data->'oubliSortieH')
                   from public.docs where collection = 'config' and id = 'settings')
                || jsonb_build_object('motifsSalaries', to_jsonb(public._motifs_salaries()), 'justifRequis', to_jsonb(public._justif_requis())),
    'tplBr', coalesce((select jsonb_object_agg(t->>'c', t->'br') from public.docs d, jsonb_array_elements(coalesce(d.data->'templates','[]'::jsonb)) t
                        where d.collection = 'config' and d.id = 'planning' and jsonb_typeof(t->'br') = 'array' and t->>'c' is not null), '{}'::jsonb),
    'demandes', coalesce((select jsonb_agg(jsonb_build_object('id', id) || (data - 'by') order by data->>'from' desc)
                            from public.docs where collection = 'demandes' and data->>'emp' = eid), '[]'::jsonb),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'day', data->>'day', 'items', data->'items', 'motif', data->>'motif',
                                   'status', data->>'status', 'at', data->'at', 'src', data->>'src',
                                   'decision', case when data ? 'decision' then jsonb_build_object('ok', data->'decision'->'ok', 'at', data->'decision'->'at',
                                        'comment', data->'decision'->>'comment', 'items', data->'decision'->'items') end)
                                   order by data->>'at' desc)
                               from public.docs where collection = 'corrections' and data->>'emp' = eid
                                and (data->>'at')::bigint > (extract(epoch from now() - interval '62 days') * 1000)::bigint), '[]'::jsonb),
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
end $function$;

-- 3. emp_heures : pointages valides du salarié pour un mois (et la veille du 1er, pour les postes de nuit).
create or replace function public.emp_heures(p_token text, p_month text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token); prev text;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if p_month !~ '^\d{4}-\d{2}$' then return jsonb_build_object('error','mois'); end if;
  prev := to_char(to_date(p_month || '-01', 'YYYY-MM-DD') - interval '1 month', 'YYYY-MM');
  return jsonb_build_object('punches', coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t', p->>'t', 'ts', (p->>'ts')::bigint, 'bn', p->>'bn', 'src', p->>'src')) order by (p->>'ts')::bigint)
      from public.docs d, jsonb_array_elements(coalesce(d.data->'p','[]'::jsonb)) p
     where d.collection = 'pointages' and d.data->>'emp' = eid and d.data->>'month' in (p_month, prev)
       and p->>'t' in ('in','pb','pe','out','jt','dj')
       and (p->'x' is null or p->'x' = 'null'::jsonb)), '[]'::jsonb));
end $function$;

-- 4. emp_correction : le salarié signale un pointage oublié (dans le délai réglé, 24 h par défaut).
create or replace function public.emp_correction(p_token text, p_t text, p_ts bigint, p_motif text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token); nowms bigint := (extract(epoch from now()) * 1000)::bigint; dl numeric; n int; nid text;
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  if p_t is null or not (p_t = any (array['in','pb','pe','out'])) then return jsonb_build_object('error','type'); end if;
  select coalesce(nullif(data->>'corrDelaiH','')::numeric, 24) into dl from public.docs where collection = 'config' and id = 'settings';
  dl := coalesce(dl, 24);
  if p_ts is null or p_ts > nowms + 300000 then return jsonb_build_object('error','futur'); end if;
  if nowms - p_ts > dl * 3600000 then return jsonb_build_object('error','delai', 'h', dl); end if;
  select count(*) into n from public.docs where collection = 'corrections' and data->>'emp' = eid and data->>'status' = 'attente';
  if n >= 10 then return jsonb_build_object('error','trop'); end if;
  nid := encode(extensions.gen_random_bytes(9), 'hex');
  insert into public.docs (collection, id, data) values ('corrections', nid, jsonb_build_object(
    'emp', eid, 'day', to_char(to_timestamp(p_ts / 1000.0) at time zone 'Europe/Paris', 'YYYY-MM-DD'),
    'items', jsonb_build_array(jsonb_build_object('t', p_t, 'ts', p_ts)),
    'motif', left(coalesce(p_motif, ''), 300), 'status', 'attente', 'at', nowms, 'src', 'mobile'));
  return jsonb_build_object('ok', true, 'id', nid);
end $function$;

-- 5. emp_correction_annuler : le salarié retire un signalement encore en attente.
create or replace function public.emp_correction_annuler(p_token text, p_id text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare eid text := public._emp_from_token(p_token);
begin
  if eid is null then return jsonb_build_object('error','session'); end if;
  update public.docs set data = data || jsonb_build_object('status','annulee','annulation',
      jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint, 'src', 'mobile')), updated_at = now()
   where collection = 'corrections' and id = p_id and data->>'emp' = eid and data->>'status' = 'attente';
  return jsonb_build_object('ok', found);
end $function$;

revoke all on function public.emp_heures(text, text) from public;
revoke all on function public.emp_correction(text, text, bigint, text) from public;
revoke all on function public.emp_correction_annuler(text, text) from public;
grant execute on function public.emp_heures(text, text) to anon, authenticated;
grant execute on function public.emp_correction(text, text, bigint, text) to anon, authenticated;
grant execute on function public.emp_correction_annuler(text, text) to anon, authenticated;
