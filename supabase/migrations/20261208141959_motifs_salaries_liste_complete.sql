-- Migration — motifs_salaries_liste_complete
-- Les demandes des salariés (tablette et téléphone) proposent par défaut toute la liste des motifs d'absence du pointage.
create or replace function public._motifs_salaries() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select array_agg(x) from public.docs d, jsonb_array_elements_text(d.data->'motifsSalaries') x
      where d.collection = 'config' and d.id = 'settings' and jsonb_typeof(d.data->'motifsSalaries') = 'array'),
    array['cp','maladie','parental','rtt','da_sanction','da_employeur','da_volontaire','css','aaj_ss','aaj_cp','aa_ss','evenementiel','trajet','at','injustifiee','at_h','paternite','mariage','mariage_enfant','deces_enfant','deces_famille','handicap_enfant','jdc','naissance','enfant_malade','deuil','hospit_enfant','cfess','maternite','map_disc','map_cons','tpt','delegation','recup_nuit','naissance_supp','preavis','tom','retard'])
$$;
revoke all on function public._motifs_salaries() from public, anon, authenticated;
