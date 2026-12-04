-- Migration 20261127131411 — pointage_demandes_conges
-- Autorise les profils « interact » à saisir des demandes de congés (collection 'demandes')

drop policy if exists docs_saisie_ins on public.docs;
drop policy if exists docs_saisie_upd on public.docs;
create policy docs_saisie_ins on public.docs for insert to authenticated
  with check (public.my_level() = 'interact' and collection in ('pointages','validations','plannings','demandes'));
create policy docs_saisie_upd on public.docs for update to authenticated
  using (public.my_level() = 'interact' and collection in ('pointages','validations','plannings','demandes'))
  with check (public.my_level() = 'interact' and collection in ('pointages','validations','plannings','demandes'));
