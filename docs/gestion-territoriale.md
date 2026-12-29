# Évolution Territoriale à 3 Niveaux — Gestion Nationale, Insulaire et Municipale

Ce document décrit les modifications apportées à la plateforme **JeMentore** pour structurer la gouvernance territoriale sur les trois îles des Comores (**Ngazidja**, **Ndzuwani**, **Mwali**), sans perte de données ni rupture des parcours existants.

---

## 1. Organisation territoriale et hiérarchie

```text
Administration Nationale (ADMIN / TECH / COORDINATOR sans bureau rattaché)
  ├── Bureau Insulaire — Ngazidja (Grande Comore)
  │     ├── Bureaux Municipaux (Moroni, Mitsamiouli, Iconi, ...)
  │     └── Élèves & Mentors (originaires vérifiés de la ville)
  ├── Bureau Insulaire — Ndzuwani (Anjouan)
  │     ├── Bureaux Municipaux (Mutsamudu, Domoni, Ouani, ...)
  │     └── Élèves & Mentors (originaires vérifiés de la ville)
  └── Bureau Insulaire — Mwali (Mohéli)
        ├── Bureaux Municipaux (Fomboni, Nioumachoua, ...)
        └── Élèves & Mentors (originaires vérifiés de la ville)
```

---

## 2. Modèle de données & Préservation des données existantes

### Nouvelles tables (`apps.territories`)
| Table SQL | Modèle Django | Rôle |
| :--- | :--- | :--- |
| `islands` | `Island` | Référentiel des 3 îles (`NGAZIDJA`, `NDZUWANI`, `MWALI`). |
| `cities` | `City` | Villes/communes rattachées à une seule île (`unique_city_per_island`, index `city_island_active_idx`). |
| `offices` | `Office` | Bureaux insulaires (`office_type='ISLAND'`, contrainte unique par île) et bureaux municipaux (`office_type='MUNICIPAL'`, `OneToOne` sur `city`, `island` non dupliqué car dérivé de `city.island`). |
| `office_users` | `OfficeUser` | Association d'un responsable à un bureau (`unique_user_per_office`) avec permissions granulaires (`can_validate_registrations`, `can_manage_municipal_offices`, `can_assign_mentors`, `can_authorize_cross_territory`, `can_view_reports`, `can_submit_reports`, `can_manage_staff`, `is_active`). |
| `territorial_reports` | `TerritorialReport` | Rapports transmis par un bureau municipal vers son bureau insulaire (`DRAFT`, `SUBMITTED`, `ACKNOWLEDGED`). |

### Évolutions des tables existantes (additives & réversibles)
- `accounts_user` (`accounts/0012`) :
  - Nouveaux rôles : `STUDENT`, `CITY_MANAGER`, `ISLAND_MANAGER` (en plus de `ADMIN`, `TECH`, `COORDINATOR`, `VOLUNTEER`, `PARENT`, `TEACHER`, `SAFEGUARDING_OFFICER`, `FINANCIAL_OFFICER`, `VISITOR`).
  - Champs : `origin_city` (FK `cities`), `origin_verified` (`bool`), `current_city` (FK `cities`), tout en conservant `island` et `city` (résidence actuelle).
- `pedagogy_student` (`pedagogy/0007` & `0008`) :
  - Champs : `origin_city` (FK `cities`), `origin_verified`, `origin_verified_by`, `origin_verified_at`, `current_city` (FK `cities`), `registration_status` (`PENDING`, `VALIDATED`, `REJECTED`), `validated_by`, `validated_at`, `student_user` (`OneToOne`).
  - La migration `0008_sync_legacy_registration_status` passe à `VALIDATED` uniquement les élèves déjà validés/appairés, **sans jamais attribuer automatiquement une `origin_city`**.
- `volunteering_volunteerprofile` (`volunteering/0008`) :
  - Champs : `origin_city`, `origin_verified`, `origin_verified_by`, `origin_verified_at`, `current_city`.
- `matching_pairing` (`matching/0004`) :
  - Champs : `assignment_scope` (`SAME_CITY`, `INTERCOMMUNAL`, `INTERISLAND`, `UNSPECIFIED`), `is_cross_territory`, `cross_territory_authorized_by`, `cross_territory_reason`, `origin_office` (FK `offices`).

---

## 3. Sécurité et cloisonnement territorial (`apps/territories/scoping.py`)

Toutes les requêtes API sont filtrées côté serveur via `get_user_territorial_scope(user)` et les helpers `scope_*_queryset(...)` en s'appuyant **uniquement sur `origin_city` vérifiée** (jamais sur la résidence actuelle) :

1. **Responsable de bureau municipal (`CITY_MANAGER`)** :
   - Accès uniquement aux élèves, demandes, binômes, séances, alertes et mentors dont `origin_city` appartient à son bureau.
   - Rejet explicite (`HTTP 403` ou `HTTP 404`) sur toute tentative d'accès ou de filtrage (`island_id` / `city_id`) visant une autre ville.
   - Les dossiers historiques non rattachés (`origin_city IS NULL` ou `origin_verified=False`) sont invisibles aux bureaux municipaux.
2. **Responsable de bureau insulaire (`ISLAND_MANAGER`)** :
   - Accès à toutes les villes de son île uniquement.
   - Création/gestion des bureaux municipaux de son île uniquement si `can_manage_municipal_offices=True`.
   - Rejet (`HTTP 403` / `HTTP 404`) sur toute autre île.
3. **Administrateur national (`ADMIN`, `TECH`, `superuser`)** :
   - Supervision des 3 îles, gestion complète des bureaux, création des comptes responsables, réglage des permissions et rattachement progressif des anciens dossiers sans ville d'origine.
4. **Anti-escalade & Audit** :
   - `UserSerializer.read_only_fields` protège `role` et `origin_verified`.
   - Un utilisateur ne peut pas modifier son propre rôle (`ManageUserDetailView`), ses propres permissions de bureau (`OfficeUserDetailView`), ni une `origin_city` déjà vérifiée.
   - Toutes les actions critiques (création/désactivation de bureaux, affectation de responsables, rattachement d'origine, validation de dossiers, création/réattribution de binômes, rapports) sont journalisées dans `AdminAuditLog`.

---

## 4. API Territoriales (`/api/territories/`)

| Endpoint | Méthode | Accès | Description |
| :--- | :--- | :--- | :--- |
| `/api/territories/islands/` | `GET` | Public | Liste des 3 îles |
| `/api/territories/cities/` | `GET`, `POST` | Public (`GET`), National / Insulaire habilité (`POST`) | Liste et ajout de villes |
| `/api/territories/my-scope/` | `GET` | Authentifié | Périmètre, bureau et droits de l'utilisateur |
| `/api/territories/offices/` | `GET`, `POST` | Responsables territoriaux | Liste et création des bureaux |
| `/api/territories/offices/<id>/` | `GET`, `PATCH`, `DELETE` | Responsables selon niveau | Modification et désactivation (`is_active=False`) |
| `/api/territories/office-users/` | `GET`, `POST` | Responsables habilités | Liste et affectation des responsables |
| `/api/territories/office-users/<id>/` | `GET`, `PATCH`, `DELETE` | Admin national / Insulaire habilité | Modification des autorisations |
| `/api/territories/managers/` | `POST` | Admin national | Création d'un compte responsable + affectation |
| `/api/territories/dashboard/` | `GET` | Responsables territoriaux | Statistiques filtrées selon le niveau territorial |
| `/api/territories/unassigned-origins/` | `GET` | Admin national | Liste des élèves/mentors sans ville d'origine vérifiée |
| `/api/territories/unassigned-origins/assign/` | `POST` | Admin national | Rattachement manuel et vérification d'origine |
| `/api/territories/reports/` | `GET`, `POST` | Responsables territoriaux | Rapports municipaux vers le bureau insulaire |
| `/api/territories/reports/<id>/` | `GET`, `PATCH` | Insulaire / National / Émetteur | Consultation et visa (`ACKNOWLEDGED`) |
| `/api/pedagogy/students/<id>/validate/` | `POST` | Responsable avec `can_validate_registrations` | Validation d'inscription + vérification ville d'origine |
| `/api/volunteering/profiles/<id>/validate-origin/` | `POST` | Responsable avec `can_validate_registrations` | Validation mentor + vérification ville d'origine |

---

## 5. Procédure de sauvegarde et déploiement en production

> **Important :** Effectuer impérativement une sauvegarde avant toute migration en production.

```bash
# 1. Sauvegarde complète PostgreSQL (à adapter avec DB_NAME / DB_USER)
pg_dump -U "$DB_USER" -h localhost -F c -f "backup_pre_territories_$(date +%Y%m%d_%H%M%S).dump" "$DB_NAME"

# 2. Vérifier le SQL généré par les migrations avant exécution (facultatif)
./venv/bin/python backend/manage.py sqlmigrate territories 0001
./venv/bin/python backend/manage.py sqlmigrate territories 0002
./venv/bin/python backend/manage.py sqlmigrate accounts 0012
./venv/bin/python backend/manage.py sqlmigrate pedagogy 0007
./venv/bin/python backend/manage.py sqlmigrate pedagogy 0008
./venv/bin/python backend/manage.py sqlmigrate volunteering 0008
./venv/bin/python backend/manage.py sqlmigrate matching 0004

# 3. Appliquer les migrations (réversibles)
./venv/bin/python backend/manage.py migrate --noinput
./venv/bin/python backend/manage.py check --deploy

# 4. Build Frontend & redémarrage des services
cd frontend && npm ci && npm run build
sudo systemctl restart gunicorn
sudo systemctl reload nginx
```

### En cas de retour arrière (Rollback des migrations)
```bash
./venv/bin/python backend/manage.py migrate volunteering 0007
./venv/bin/python backend/manage.py migrate matching 0003
./venv/bin/python backend/manage.py migrate pedagogy 0006
./venv/bin/python backend/manage.py migrate accounts 0011
./venv/bin/python backend/manage.py migrate territories zero
```

---

## 6. Interfaces Frontend & Système de Design (Mode Clair Strict)

- **Tokens globaux (`frontend/src/index.css`)** : verrouillage de `:root` en `color-scheme: light` (`--navbar-height: 74px`, `--jm-bg`, `--jm-surface`, `--jm-border`, `--jm-accent`) sans basculement sombre automatique système.
- **Navigation & identité (`Navbar.tsx`, `BrandLogo.tsx`, `TerritorialBanner.tsx`)** :
  - Barre supérieure en 3 zones sur fond translucide homogène (`backdrop-filter: saturate(180%) blur(16px)`), bordure inférieure `1px`, logo sans micro-sous-texte à hauteur `<= 64px`, liens plats sans capsule et menu compte déroulant unique (`Coordination` / espace du rôle, `Profil`, `Déconnexion`).
  - Bandeau territorial `TerritorialBanner` affichant en permanence le rôle, l'île, la ville et le bureau de rattachement.
- **Tableaux de bord & parcours adaptés** :
  - `TerritoriesAdminTab.tsx` (intégré à `AdminControlDashboard.tsx`) : gestion des îles, villes, bureaux, responsables et dossiers non rattachés.
  - `TerritorialManagerDashboard.tsx` : KPI territoriaux et gestion des rapports municipaux/insulaires.
  - `CoordinatorDashboard.tsx` : mode clair strict (`.jm-coord-light`), sélecteur de portée (*Même ville* / *Autres villes de l'île* / *Toutes les îles*), vivier bénévole compact ouvrant un tiroir latéral de détails ancré sous la navbar, et tableau *Élèves & Demandes* optimisé (badges `À rattacher`, troncature matières `+N`).
  - `VolunteerDashboard.tsx` : mode clair strict, en-tête/sidebar allégés et onglets hiérarchisés.
  - `OriginResidenceSelector.tsx` : séparation explicite *Ville d'origine* vs *Résidence actuelle* dans `ProfilePage`, `RequestSupportPage`, `MentorProfileSetupPage` et `FamilyStudentIntakeModal`.
  - `HomePage.tsx` : polissage des sections *« La mobilisation en chiffres »* et *« Message du directeur »*.
