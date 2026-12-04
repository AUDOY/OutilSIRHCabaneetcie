-- Instantané de structure — 4 décembre 2026
-- Ces tables existent dans Supabase mais n'ont pas été créées par une migration.
-- Elles forment un modèle « relationnel » (salariés, équipes, pointages, congés…)
-- qui n'est PAS utilisé par index.html (l'application enregistre tout dans public.docs).
-- Ce fichier sert de référence et permet de recréer ces tables ailleurs.
-- Les règles d'accès (RLS) et fonctions associées ne sont pas reprises ici.

create table if not exists public.settings (
  id integer not null default 1,
  max_heures_jour numeric not null default 10,
  max_heures_semaine numeric not null default 48,
  repos_quotidien_h numeric not null default 11,
  max_jours_consecutifs integer not null default 5,
  max_dimanches_mois_forfait integer not null default 2,
  tolerance_retard_min integer not null default 15,
  constraint settings_pkey primary key (id),
  constraint settings_id_check check (id = 1)
);

create table if not exists public.leave_types (
  code text not null,
  libelle text not null,
  decompte text not null default 'ouvrables',
  impute_cp boolean not null default false,
  demandable boolean not null default true,
  couleur text not null default '#C08A2B',
  constraint leave_types_pkey primary key (code),
  constraint leave_types_decompte_check check (decompte in ('ouvrables','ouvres','calendaires'))
);

create table if not exists public.teams (
  id uuid not null default gen_random_uuid(),
  nom text not null,
  chef_id uuid,
  couleur text not null default '#2F5D46',
  constraint teams_nom_key unique (nom),
  constraint teams_pkey primary key (id)
);

create table if not exists public.employees (
  id uuid not null default gen_random_uuid(),
  user_id uuid,
  email text,
  role text not null default 'salarie',
  matricule text,
  nom text not null,
  prenom text not null,
  team_id uuid,
  poste text,
  classification text,
  type_contrat text not null default 'CDI',
  date_entree date,
  date_fin_contrat date,
  motif_cdd text,
  mode_temps text not null default 'heures',
  heures_hebdo numeric default 35,
  quota_forfait integer default 218,
  ferie_autorise boolean not null default false,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  constraint employees_pkey primary key (id),
  constraint employees_email_key unique (email),
  constraint employees_matricule_key unique (matricule),
  constraint employees_user_id_key unique (user_id),
  constraint employees_team_id_fkey foreign key (team_id) references public.teams(id) on delete set null,
  constraint employees_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null,
  constraint employees_mode_temps_check check (mode_temps in ('heures','forfait_jours')),
  constraint employees_role_check check (role in ('rh','chef','salarie')),
  constraint employees_type_contrat_check check (type_contrat in ('CDI','CDD','Saisonnier','Apprentissage','Professionnalisation','Stage'))
);

alter table public.teams
  add constraint teams_chef_fk foreign key (chef_id) references public.employees(id) on delete set null;

-- Données personnelles sensibles : à ne jamais exposer sans règles d'accès strictes
create table if not exists public.employees_private (
  employee_id uuid not null,
  date_naissance date,
  num_secu text,
  adresse text,
  telephone text,
  contact_urgence text,
  iban text,
  constraint employees_private_pkey primary key (employee_id),
  constraint employees_private_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade
);

create table if not exists public.bornes (
  user_id uuid not null,
  nom text not null default 'Tablette',
  constraint bornes_pkey primary key (user_id),
  constraint bornes_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade
);

create table if not exists public.pins (
  employee_id uuid not null,
  pin_hash text not null,
  echecs integer not null default 0,
  bloque_jusqu timestamptz,
  constraint pins_pkey primary key (employee_id),
  constraint pins_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade
);

create table if not exists public.time_entries (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  type text not null,
  horodatage timestamptz not null default now(),
  source text not null default 'tablette',
  motif text,
  saisi_par uuid,
  supprime boolean not null default false,
  created_at timestamptz not null default now(),
  constraint time_entries_pkey primary key (id),
  constraint time_entries_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint time_entries_saisi_par_fkey foreign key (saisi_par) references public.employees(id),
  constraint time_entries_source_check check (source in ('tablette','manuel','correction')),
  constraint time_entries_type_check check (type in ('arrivee','debut_pause','fin_pause','depart'))
);

create table if not exists public.shifts (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  jour date not null,
  debut time not null,
  fin time not null,
  pause_min integer not null default 0,
  poste text,
  note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint shifts_pkey primary key (id),
  constraint shifts_created_by_fkey foreign key (created_by) references public.employees(id),
  constraint shifts_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade
);

create table if not exists public.forfait_jours (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  jour date not null,
  portion text not null,
  repos_11h boolean not null,
  commentaire text,
  created_at timestamptz not null default now(),
  constraint forfait_jours_pkey primary key (id),
  constraint forfait_jours_employee_id_jour_portion_key unique (employee_id, jour, portion),
  constraint forfait_jours_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint forfait_jours_portion_check check (portion in ('journee','matin','apres_midi'))
);

create table if not exists public.leave_requests (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  type_code text not null,
  date_debut date not null,
  date_fin date not null,
  demi_debut boolean not null default false,
  demi_fin boolean not null default false,
  nb_jours numeric not null default 0,
  motif text,
  statut text not null default 'en_attente',
  chef_par uuid,
  chef_le timestamptz,
  rh_par uuid,
  rh_le timestamptz,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint leave_requests_pkey primary key (id),
  constraint leave_requests_chef_par_fkey foreign key (chef_par) references public.employees(id),
  constraint leave_requests_created_by_fkey foreign key (created_by) references public.employees(id),
  constraint leave_requests_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint leave_requests_rh_par_fkey foreign key (rh_par) references public.employees(id),
  constraint leave_requests_type_code_fkey foreign key (type_code) references public.leave_types(code),
  constraint leave_requests_check check (date_fin >= date_debut),
  constraint leave_requests_statut_check check (statut in ('en_attente','valide_chef','valide','refuse','annule'))
);

create table if not exists public.cp_mouvements (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  compteur text not null,
  valeur numeric not null,
  nature text not null,
  ref text,
  leave_request_id uuid,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint cp_mouvements_pkey primary key (id),
  constraint cp_mouvements_employee_id_ref_key unique (employee_id, ref),
  constraint cp_mouvements_created_by_fkey foreign key (created_by) references public.employees(id),
  constraint cp_mouvements_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint cp_mouvements_leave_request_id_fkey foreign key (leave_request_id) references public.leave_requests(id) on delete set null,
  constraint cp_mouvements_compteur_check check (compteur in ('N','N-1')),
  constraint cp_mouvements_nature_check check (nature in ('acquisition','prise','reprise','ajustement','cloture'))
);

create table if not exists public.alerts (
  id uuid not null default gen_random_uuid(),
  employee_id uuid,
  jour date not null default ((now() at time zone 'Europe/Paris'))::date,
  type text not null,
  niveau text not null default 'attention',
  message text not null,
  traitee boolean not null default false,
  traitee_par uuid,
  traitee_le timestamptz,
  created_at timestamptz not null default now(),
  constraint alerts_pkey primary key (id),
  constraint alerts_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint alerts_traitee_par_fkey foreign key (traitee_par) references public.employees(id),
  constraint alerts_niveau_check check (niveau in ('info','attention','critique'))
);

create table if not exists public.documents (
  id uuid not null default gen_random_uuid(),
  employee_id uuid not null,
  nom text not null,
  categorie text not null default 'autre',
  chemin text not null,
  visible_salarie boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint documents_pkey primary key (id),
  constraint documents_chemin_key unique (chemin),
  constraint documents_created_by_fkey foreign key (created_by) references public.employees(id),
  constraint documents_employee_id_fkey foreign key (employee_id) references public.employees(id) on delete cascade,
  constraint documents_categorie_check check (categorie in ('contrat','avenant','bulletin','attestation','arret','autre'))
);

alter table public.settings          enable row level security;
alter table public.leave_types       enable row level security;
alter table public.teams             enable row level security;
alter table public.employees         enable row level security;
alter table public.employees_private enable row level security;
alter table public.bornes            enable row level security;
alter table public.pins              enable row level security;
alter table public.time_entries      enable row level security;
alter table public.shifts            enable row level security;
alter table public.forfait_jours     enable row level security;
alter table public.leave_requests    enable row level security;
alter table public.cp_mouvements     enable row level security;
alter table public.alerts            enable row level security;
alter table public.documents         enable row level security;
