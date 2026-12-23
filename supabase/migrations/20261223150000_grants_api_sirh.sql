-- Projet « Cabane RH Fr » : les nouveaux projets Supabase n'ouvrent plus les tables à l'API par défaut.
-- Accès accordé aux utilisateurs connectés ; les règles RLS restent le seul filtre.
grant select, insert, update, delete on public.docs, public.members, public.member_invites, public.leases, public.dossiers, public.dossier_maj to authenticated;
grant all on public.docs, public.members, public.member_invites, public.leases, public.dossiers, public.dossier_maj, public.emp_sessions, public.emp_login_guard to service_role;
grant execute on function public.doc_acquire(text,text,text,integer), public.doc_update(text,text,jsonb), public.add_member(text,text,text), public.my_level() to service_role;
