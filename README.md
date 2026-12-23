# OutilSIRHCabaneetcie

Outil de gestion RH de Cabane & Cie / Fungy Family : planning, pointage, contrôle des absences et variables de paie.

- **Interface** : deux pages (`index.html` et `salarie.html`), leurs styles dans `css/` et leur code dans `js/`, publiées avec GitHub Pages.
- **Données** : projet Supabase « Cabane RH Fr » `pbxmhdpbjdvqnhglfwfj` (région eu-west-3, Paris), séparé du projet GMAO depuis le 23/12/2026.

## Contenu du dépôt

| Chemin | Rôle |
|---|---|
| `index.html` | L'application (RH, chefs d'équipe, tablette de pointage) |
| `salarie.html` | Espace salarié sur téléphone : solde de congés, demandes, planning publié, dossier |
| `css/style.css`, `css/salarie.css` | Mise en forme des deux pages |
| `images/` | Logos Cabane & Cie |
| `js/` | Code de l'outil, un fichier par partie (voir ci-dessous) |
| `supabase/functions/dossier-doc/` | Fonction de téléchargement par le salarié des documents de son dossier et de ses justificatifs d'absence |
| `supabase/migrations/` | Structure de la base, dans l'ordre où elle a été créée |
| `supabase/schema_relationnel_snapshot.sql` | Tables présentes dans Supabase mais non utilisées par `index.html` (référence) |

### Migrations

| Fichier | Ce qu'il met en place |
|---|---|
| `20261124145025_sirh_schema_initial.sql` | Tables d'import RH : salariés, affectations, contrats, compteurs CP (SILAE), entretiens |
| `20261124152211_pointage_schema.sql` | Comptes et niveaux d'accès (`members`), stockage des données de l'application (`docs`), verrous d'édition (`leases`), invitations, dossier des justificatifs |
| `20261127131411_pointage_demandes_conges.sql` | Saisie des demandes de congés par les profils « interact » |
| `20261127132642_espace_salarie_mobile.sql` | Espace salarié sur téléphone : connexion (remplacée le 08/12 par matricule + date de naissance), blocage après 5 essais, demandes et annulations |
| `20261127133835_espace_salarie_motifs_parametrables.sql` | Motifs d'absence proposés aux salariés réglables dans les paramètres |
| `20261127141955_espace_salarie_planning_publie.sql` | Le salarié ne voit que le planning publié |
| `20261208110317_pointage_reserve_aux_bornes.sql` | Pointage accepté uniquement depuis une tablette déclarée borne par les RH |
| `20261208131537_espace_salarie_connexion_date_naissance.sql` | Connexion des salariés sur téléphone par matricule + date de naissance |
| `20261218140000_espace_salarie_heures_oublis_pauses.sql` | Espace salarié : « Mes heures », signalement d'oubli de pointage (24 h), pauses prévues ; signalements autorisés aux comptes Saisie |
| `20261218150000_espace_salarie_dossier_complet.sql` | Dossier complet dans l'espace salarié (bulletins, justificatifs, contrat) et changements de données soumis à validation RH |
| `20261208132115_dossiers_salaries.sql` | Dossiers salariés (identité, contrat, NIR, IBAN, documents) réservés aux RH et à l'intéressé |

## Fichiers du dossier `js/`

Les fichiers sont chargés dans l'ordre ci-dessous par `index.html` ; **l'ordre compte** (un fichier peut utiliser ce que les précédents définissent). `app.js` doit rester le dernier.

| Fichier | Contenu |
|---|---|
| `config.js` | **Adresse et clé publique Supabase : le seul endroit à modifier pour changer de projet** (utilisé aussi par `salarie.html`) |
| `supabase.js` | Lecture et écriture des données, temps réel, connexion des comptes RH et chefs |
| `images.js` | Logos intégrés (bandeau, relevés) |
| `commun.js` | Motifs d'absence, dates, jours fériés, messages, noms |
| `calculs.js` | Calcul des heures, alertes, forfaits jours, pointages en attente hors ligne |
| `interface.js` | Menu, rafraîchissement de la page, fenêtres |
| `pointage.js` | Page de pointage de la tablette, « Ma journée » |
| `equipes.js` | Vue Équipes et détail des pointages |
| `rh.js` | Onglets Ressources humaines (heures, comptes, salariés, intégration, historique, responsables, règles, export, cumuls) |
| `planning.js` | Planning, horaires types, plannings types, sélection multiple, modification en masse |
| `absences.js` | Calendrier des absences, filtres, compteurs de congés |
| `conges.js` | Demandes d'absence et de congés, validation chef puis RH |
| `corrections.js` | Oublis de pointage signalés par les salariés (tablette, téléphone) : avis du chef, validation RH, correction tracée |
| `tableau-de-bord.js` | Tableau de bord RH |
| `exports.js` | Relevés mensuels, préparation de l'export de paie |
| `statistiques.js` | Statistiques |
| `proposition-planning.js` | Proposition automatique de planning |
| `salaries.js` | Tablettes de pointage, dossiers salariés (NIR, IBAN, documents), utilitaires d'import/export |
| `dossiers-salaries.js` | Dépôt en masse des bulletins de salaire (PDF unique de SILAE découpé par matricule) et validation des changements de données demandés par les salariés |
| `actions.js` | Ce que fait chaque bouton |
| `app.js` | Démarrage : clics, saisies, navigation, mises à jour périodiques |
| `salarie.js`, `images-salarie.js` | Code et images de l'espace salarié (`salarie.html`) |

Il n'y a ni outil de compilation ni bibliothèque à installer : ce sont de simples fichiers JavaScript.

## Tester en local

1. Télécharger le dépôt (bouton **Code → Download ZIP**) et le décompresser.
2. Ouvrir `index.html` (ou `salarie.html`) par **double-clic** : la page s'ouvre dans le navigateur, connectée aux vraies données Supabase.
3. Garder les dossiers `css/`, `js/` et `images/` **à côté** des pages : sans eux, la page reste blanche.

Attention : en local comme en ligne, ce sont les **vraies données** ; une modification faite pendant un test est enregistrée.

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
4. Dans `js/config.js`, remplacer l'URL du projet et la clé publique (`anon`) par celles du nouveau projet (Supabase → Project Settings → API). Les deux pages utilisent ce même fichier.

## Mettre en ligne

GitHub → **Settings → Pages** → Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`.

## Sécurité

- Seule la clé **publique** (`anon`) figure dans `js/config.js` ; elle est faite pour être visible. La protection des données repose sur la connexion et les règles d'accès (RLS) de Supabase.
- Ne jamais mettre dans ce dépôt la clé `service_role`, un mot de passe ou un export de données salariés.
- Ce dépôt est public : tout le monde peut lire le code, personne ne peut lire les données sans compte autorisé.

## Pointage

- Sur la tablette, le salarié pointe avec son **matricule (5 chiffres)**.
- Le pointage n'est possible que sur un appareil déclaré **borne** par un compte RH (écran Pointer, première fois sur la tablette).

## Mise à jour du site

Remplacer les fichiers modifiés (pages, `css/`, `js/`, `images/`) par les nouvelles versions **sous le même nom et au même endroit** (un fichier téléchargé renommé `index (1).html` ou `planning (1).js` n'est pas pris en compte). En cas de doute, envoyer tout le contenu de l'archive.
