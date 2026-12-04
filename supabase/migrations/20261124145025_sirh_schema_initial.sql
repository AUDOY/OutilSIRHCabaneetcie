-- Migration 20261124145025 — sirh_schema_initial
-- Tables d'import des données RH (salariés, affectations, contrats, compteurs CP, entretiens)

create extension if not exists unaccent;

create table public.salaries (
  matricule text primary key,
  nom text not null,
  prenom text,
  date_entree date,
  date_fin_contrat date,
  emploi text,
  equipes text,
  actif boolean not null default true,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.affectations (
  id bigint generated always as identity primary key,
  matricule text references public.salaries(matricule) on update cascade,
  prenom text,
  nom text not null,
  equipe text,
  poste text,
  poste_factorial text,
  equipe_factorial text,
  date_reference date not null default '2026-07-15',
  created_at timestamptz not null default now()
);

create table public.contrats (
  id bigint generated always as identity primary key,
  matricule text references public.salaries(matricule) on update cascade,
  nom_complet text not null,
  type_contrat text not null,
  date_debut date not null,
  date_fin date,
  created_at timestamptz not null default now()
);

create table public.compteurs_conges (
  id bigint generated always as identity primary key,
  matricule text not null references public.salaries(matricule) on update cascade,
  date_arrete date not null,
  etablissement text,
  cp_n1_acquis numeric(6,2), cp_n1_pris numeric(6,2), cp_n1_solde numeric(6,2),
  cp_n_acquis numeric(6,2), cp_n_pris numeric(6,2), cp_n_solde numeric(6,2),
  rtt_acquis numeric(6,2), rtt_pris numeric(6,2), rtt_solde numeric(6,2),
  source text default 'SILAE',
  created_at timestamptz not null default now(),
  unique (matricule, date_arrete)
);

create table public.entretiens (
  id bigint generated always as identity primary key,
  matricule text references public.salaries(matricule) on update cascade,
  nom text not null,
  prenom text,
  poste text,
  date_debut_contrat date,
  date_dernier_entretien date,
  prochain_entretien text,
  responsable text,
  statut_contrat text,
  created_at timestamptz not null default now()
);

create index on public.affectations(matricule);
create index on public.contrats(matricule);
create index on public.entretiens(matricule);

-- Fonction de normalisation des noms pour rapprocher les fichiers
create or replace function public.norm_nom(t text) returns text
language sql immutable as $$
  select regexp_replace(upper(public.unaccent(coalesce(t,''))), '[^A-Z]+', ' ', 'g')
$$;

alter table public.salaries enable row level security;
alter table public.affectations enable row level security;
alter table public.contrats enable row level security;
alter table public.compteurs_conges enable row level security;
alter table public.entretiens enable row level security;
