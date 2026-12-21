-- Migration 20261208131537 — espace_salarie_connexion_date_naissance
-- Connexion des salariés sur téléphone par matricule + date de naissance (remplace le code à 6 chiffres).
drop function if exists public.emp_login(text,text);
create or replace function public.emp_login(p_matricule text, p_naissance date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g record; e record; n int; tok text; m text := trim(coalesce(p_matricule,''));
begin
  if m = '' or p_naissance is null then return jsonb_build_object('error','bad_credentials'); end if;
  select * into g from public.emp_login_guard where matricule = m;
  if found and g.locked_until is not null and g.locked_until > now() then return jsonb_build_object('error','locked'); end if;
  select id, data into e from public.docs
   where collection = 'employees' and data->>'matricule' = m
     and coalesce((data->>'actif')::boolean, true)
     and data->>'naissance' = to_char(p_naissance, 'YYYY-MM-DD')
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
revoke all on function public.emp_login(text,date) from public;
grant execute on function public.emp_login(text,date) to anon, authenticated;
delete from public.emp_sessions;
