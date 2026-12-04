# OutilSIRHCabaneetcie

Outil de gestion RH de Cabane & Cie / Fungy Family : planning, pointage, contrôle des absences et variables de paie.

- **Interface** : une seule page, `index.html`, publiée avec GitHub Pages.
- **Données** : projet Supabase `imshktitkfqtszpuwcwf` (région eu-west-1).

## Contenu du dépôt

| Chemin | Rôle |
|---|---|
| `index.html` | L'application (RH, chefs d'équipe, tablette de pointage) |
| `supabase/migrations/` | Structure de la base, dans l'ordre où elle a été créée |
| `supabase/schema_relationnel_snapshot.sql` | Tables présentes dans Supabase mais non utilisées par `index.html` (référence) |

### Migrations

| Fichier | Ce qu'il met en place |
|---|---|
| `20261124145025_sirh_schema_initial.sql` | Tables d'import RH : salariés, affectations, contrats, compteurs CP (SILAE), entretiens |
| `20261124152211_pointage_schema.sql` | Comptes et niveaux d'accès (`members`), stockage des données de l'application (`docs`), verrous d'édition (`leases`), invitations, dossier des justificatifs |
| `20261127131411_pointage_demandes_conges.sql` | Saisie des demandes de congés par les profils « interact » |
| `20261127132642_espace_salarie_mobile.sql` | Espace salarié sur téléphone : connexion matricule + code à 6 chiffres, blocage après 5 essais, demandes et annulations |
| `20261127133835_espace_salarie_motifs_parametrables.sql` | Motifs d'absence proposés aux salariés réglables dans les paramètres |
| `20261127141955_espace_salarie_planning_publie.sql` | Le salarié ne voit que le planning publié |

## Niveaux d'accès

| Niveau | Droits |
|---|---|
| `admin` (RH) | Tout lire et modifier, gérer les comptes |
| `interact` (chefs d'équipe, tablette) | Lire ; saisir pointages, validations, plannings et demandes |
| `read` | Lecture seule |

Un compte obtient son niveau automatiquement à sa création s'il a été invité au préalable (table `member_invites`).

## Installer sur un nouveau projet Supabase

1. Créer le projet Supabase.
2. Dans **SQL Editor**, exécuter les fichiers de `supabase/migrations/` **dans l'ordre des noms**.
3. Dans la migration `20261124152211`, remplacer l'adresse du premier administrateur si besoin.
4. Dans `index.html`, remplacer l'URL du projet et la clé publique (`anon`) par celles du nouveau projet (Supabase → Project Settings → API).

## Mettre en ligne

GitHub → **Settings → Pages** → Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`.

## Sécurité

- Seule la clé **publique** (`anon`) figure dans `index.html` ; elle est faite pour être visible. La protection des données repose sur la connexion et les règles d'accès (RLS) de Supabase.
- Ne jamais mettre dans ce dépôt la clé `service_role`, un mot de passe ou un export de données salariés.
- Ce dépôt est public : tout le monde peut lire le code, personne ne peut lire les données sans compte autorisé.
