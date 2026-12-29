# Guide Architecture, Reprise en Main & Audit de Sécurité — JeMentore (`solidarite-educative-comores`)

> **Date de mise à jour :** 29 décembre 2026  
> **Périmètre analysé :** Dépôt complet (`backend/` Django REST Framework, `frontend/` React/Vite, `frontend/nginx.conf`, `docker-compose.yml`, `.github/workflows/main.yml`, `backend/.env.example`, `docs/gestion-territoriale.md`).  
> **Règle de lecture :** Chaque constat ci-dessous distingue explicitement **ce qui est prouvé dans le code** (avec fichier et lignes exacts) de **ce qui doit être contrôlé directement sur le VPS OCI (`eu-paris-1`)**.

---

## Résumé exécutif — État de santé du projet : 🟢 **PRÊT CODE / CONTRÔLES VPS À EFFECTUER**

- **Ce qui est solide (Prêt / Vert) :**
  - Architecture claire par apps Django (`accounts`, `pedagogy`, `volunteering`, `matching`, `sessions_track`, `safeguarding`, `finance`, `cms`, `admin_dashboard`, `core`).
  - Parcours d'authentification complet (email vérifié, OTP nouvel appareil avec cooldown + plafond, appareil de confiance, rotation & blacklist JWT, changement e-mail/téléphone confirmé par code).
  - Couche notifications découpée par responsabilités (`backend/apps/core/notifications/`) avec façade rétrocompatible `emails.py`, masquage des adresses e-mail dans les journaux (`mask_email`), rappels automatiques de séances et adaptateur OCI ONS tolérant aux pannes.
  - Gestion d'erreurs unifiée (`exceptions.py` avec `reference_id` `ERR-...`, `errorBus.ts`, `ErrorToaster.tsx`, `AppErrorBoundary.tsx`).
  - Contrôles d'accès IDOR corrigés (**F-01**), modération avant publication publique des témoignages et missions (**F-02**), validation stricte des images raster via Pillow + blocage SVG (**F-05**), durcissement `settings.py`/`docker-compose.yml`/CI SSH (**F-03**, **F-04**), throttling DRF/Nginx (**F-06**), stockage session unifié (`authStorage.ts`, **F-07**), en-têtes sécurité & CSP Nginx (**F-09**, **F-10**), et lazy-loading des dashboards React (**L-08**).
- **Ce qui reste à contrôler directement sur le VPS OCI (`eu-paris-1`) avant ouverture publique (**Partie 3**) :**
  - Paramètres réels de `backend/.env` (`DEBUG=False`, `SECRET_KEY` 64+ car., `ALLOWED_HOSTS`, `DB_PASSWORD`, SMTP/OCI).
  - Configuration Nginx réelle du VPS (`/etc/nginx/sites-enabled/*`) : HTTPS Certbot, `limit_req`, `client_max_body_size`, en-têtes sécurité et `/media/`.
  - Droits `sudoers` limités et tâches `cron` (`send_scheduled_celebration_emails` et `send_session_reminders`).

---

## Partie 1 — Comprendre le projet & cartographie du code

### 1.1 Flux de bout en bout & frontières de responsabilité

```mermaid
flowchart LR
    U["Navigateur (React 18 + Vite)"] -->|HTTPS /| NG["Nginx (Reverse Proxy + dist/)"]
    NG -->|/api/* et /admin/| GU["Gunicorn (config.wsgi)"]
    NG -->|/media/*| MEDIA["backend/media/"]
    GU --> MW["MaintenanceMiddleware\n(apps/core/middleware.py)"]
    MW --> DRF["Django REST Framework\n(JWT + Permissions + Exceptions FR)"]
    DRF --> DB[("PostgreSQL (prod)\nou SQLite (local)")]
    DRF --> NOTIF["apps/core/notifications/"]
    NOTIF --> SMTP["SMTP / OCI Email Delivery\n(Utilisateurs & Équipes)"]
    NOTIF --> ONS["OCI Notifications (ONS)\n(Topics internes)"]
```

**Frontières de responsabilité :**
- **Frontend React/Vite** : affichage, routing SPA, validation ergonomique (non fiable pour la sécurité), stockage de session client, interception HTTP (`401`/`503`/`>=500`). Aucune règle métier critique ni secret.
- **DRF (Views / Serializers / Permissions)** : contrat HTTP, authentification JWT, contrôle d'accès (rôles + appartenance objet), validation des types/contraintes d'entrée, orchestration vers la couche métier/notifications.
- **Couche métier & notifications (`services.py`, `automation.py`, `notifications/`)** : scoring matching, agrégation stats/PDF, règles d'envoi e-mails et OCI ONS isolées des vues.
- **Base de données (PostgreSQL prod / SQLite dev)** : intégrité référentielle, contraintes d'unicité (`unique_together`, `UniqueConstraint`), migrations versionnées.

### 1.2 Cartographie Backend (`backend/`)

| Dossier / Fichier | Rôle exact |
| :--- | :--- |
| [backend/config/settings.py](backend/config/settings.py) | Configuration Django, PostgreSQL/SQLite, `SimpleJWT`, `CORS`, SMTP, OCI ONS, `LOGGING`. |
| [backend/config/urls.py](backend/config/urls.py) | Routage racine `/admin/`, `/api/*` et handlers JSON `404`/`500` sur `/api/`. |
| [backend/apps/accounts/](backend/apps/accounts/) | Modèle `User` (rôles, `gender`, `birth_date`, `avatar`), OTP nouvel appareil (`LoginOTP`), `TrustedDevice`, vérification e-mail, reset mot de passe, changement e-mail/téléphone par code, avatars SVG. |
| [backend/apps/core/exceptions.py](backend/apps/core/exceptions.py) | `custom_exception_handler` : réponses JSON normalisées en français avec `code`, `status`, `errors` et `reference_id` (`ERR-...`) sur 500. |
| [backend/apps/core/middleware.py](backend/apps/core/middleware.py) | `MaintenanceMiddleware` : bloque `/api/` en HTTP `503` (sauf préfixes autorisés et comptes `ADMIN`/`TECH`). |
| [backend/apps/core/models.py](backend/apps/core/models.py) & [views.py](backend/apps/core/views.py) | `AnnouncementPopup` (administrable via Django Admin) + `GET /api/core/popups/active/`. |
| [backend/apps/core/emails.py](backend/apps/core/emails.py) & [notifications/](backend/apps/core/notifications/) | Façade rétrocompatible (`emails.py`) + package modulaire (`config.py`, `formatting.py`, `rendering.py`, `dispatcher.py`, `transports/email.py`, `transports/oci_ons.py`, `domains/*.py`). |
| [backend/apps/cms/](backend/apps/cms/) | Pages, articles, chiffres clés, témoignages, FAQ, contacts, partenaires, jalons, bureau (`BoardMember`), slides, statut site, studio e-mails (`EmailCampaign`), automatisations opt-in (`AutomatedEmailRule` + commande `send_scheduled_celebration_emails`), rapport d'impact + PDF. |
| [backend/apps/pedagogy/](backend/apps/pedagogy/) | Matières (`Subject`), élèves (`Student` avec `anonymous_code`), demandes d'accompagnement (`SupportRequest`), objectifs pédagogiques (`LearningObjective`). |
| [backend/apps/volunteering/](backend/apps/volunteering/) | Profils bénévoles (`VolunteerProfile`), appels à bénévoles (`PublicMission`), candidatures (`MissionApplication`), attestation PDF. |
| [backend/apps/matching/](backend/apps/matching/) | Binômes (`Pairing`), historique (`PairingHistory`), carnet de liaison (`LiaisonNote`), moteur de suggestion, réattribution. |
| [backend/apps/sessions_track/](backend/apps/sessions_track/) | Séances planifiées (`TutoringSession`) et comptes rendus (`SessionReport`). |
| [backend/apps/territories/](backend/apps/territories/) | Îles (`Island`), villes (`City`), bureaux insulaires/municipaux (`Office`, `OfficeUser`), rapports (`TerritorialReport`) et cloisonnement strict `scoping.py` (`403` hors périmètre). |
| [backend/apps/safeguarding/](backend/apps/safeguarding/) | Alertes (`Alert`) et signalements confidentiels protection des mineurs (`ConfidentialReport`). |
| [backend/apps/finance/](backend/apps/finance/) | Dons (`Donation` — création publique forcée en `PLEDGED`, gestion interne uniquement), dépenses (`Expense`), campagnes (`FinancialCampaign`). |
| [backend/apps/admin_dashboard/](backend/apps/admin_dashboard/) | Centre de contrôle 360° réservé `ADMIN`/`TECH` : stats CPU/RAM/DB, services `systemd`, lecture logs, journal d'audit `AdminAuditLog`. |

### 1.3 Cartographie Frontend (`frontend/src/`)

| Fichier | Rôle exact |
| :--- | :--- |
| [frontend/src/App.tsx](frontend/src/App.tsx) | Routeur principal, `RoleGuard`, `AppErrorBoundary`, `ErrorToaster`, écouteur `unhandledrejection`. |
| [frontend/src/api/client.ts](frontend/src/api/client.ts) | Client Axios (`baseURL: /api`, timeout 30s), injection `Bearer`, refresh JWT sur `401`, redirection `/maintenance` sur `503`, remontée erreurs `>=500`/réseau. |
| [frontend/src/context/AuthContext.tsx](frontend/src/context/AuthContext.tsx) | État d'authentification global (`user`, `login`, `logout`, `updateUser`), synchro `/auth/me/`. |
| [frontend/src/utils/errorBus.ts](frontend/src/utils/errorBus.ts) & [ErrorToaster.tsx](frontend/src/components/ErrorToaster.tsx) | Parsing sûr des erreurs (filtre le HTML 502/504/500), bus de notifications et toasts accessibles. |
| [frontend/src/components/Navbar.tsx](frontend/src/components/Navbar.tsx) | Barre de navigation supérieure en 3 zones (logo adaptatif, liens plats, CTA don + menu compte déroulant). |
| [frontend/src/components/Layout.tsx](frontend/src/components/Layout.tsx) | Structure commune (`Navbar`, `AnnouncementPopup`, `<Outlet />`, `Footer`, polling statut maintenance). |
| [frontend/src/pages/dashboard/DashboardRouter.tsx](frontend/src/pages/dashboard/DashboardRouter.tsx) | Routage du tableau de bord selon `user.role` (`ADMIN`/`TECH`, `ISLAND_MANAGER`, `CITY_MANAGER`, `STUDENT`, `VOLUNTEER`, `PARENT`/`TEACHER`, `COORDINATOR`, `SAFEGUARDING_OFFICER`, `FINANCIAL_OFFICER`). |
| [frontend/src/pages/territories/TerritorialManagerDashboard.tsx](frontend/src/pages/territories/TerritorialManagerDashboard.tsx) & [TerritoriesAdminTab.tsx](frontend/src/pages/admin/components/TerritoriesAdminTab.tsx) | Tableaux de bord territoriaux, gestion des bureaux/responsables et rattachement d'origine. |

---

## Partie 2 — Audit de sécurité orienté preuves

### Synthèse des risques détectés (tous corrigés dans le dépôt)

| ID | Gravité | Domaine | Statut | Résumé du correctif appliqué |
| :--- | :--- | :--- | :--- | :--- |
| **F-01** | **Critique** | Permissions / IDOR DRF | ✅ **Corrigé** | `PairingListCreateView`/`PairingDetailView` restreints à `IsAdminOrCoordinator` en écriture ; vérification d'appartenance dans `LiaisonNoteListCreateView`, `TutoringSessionDetailView` et `LearningObjective*` (`get_queryset` + `perform_create/update`). |
| **F-02** | **Critique** | Permissions DRF | ✅ **Corrigé** | `TestimonialListView` force `is_published=False, is_featured=False` pour les soumissions publiques ; `PublicMissionListView` force `status=PENDING` (migration `volunteering.0007`) et `PublicMissionDetailView` masque les missions non ouvertes au public. |
| **F-03** | **Élevée** | Settings Django Prod | ✅ **Corrigé** | `SECRET_KEY` obligatoire si `DEBUG=False`, `ALLOWED_HOSTS` lu depuis l'env sans `'*'`, `CORS_ALLOWED_ORIGINS` restreint à `CSRF_TRUSTED_ORIGINS` en prod, flags `SECURE_*` et `X_FRAME_OPTIONS = 'DENY'` activés si `not DEBUG`. |
| **F-04** | **Élevée** | Secrets & Docker / CI | ✅ **Corrigé** | `docker-compose.yml` basculé sur `env_file: ./backend/.env` ; `.github/workflows/main.yml` n'utilise plus `StrictHostKeyChecking=no` (`SSH_KNOWN_HOSTS` / `known_hosts` vérifié). |
| **F-05** | **Élevée** | Uploads de fichiers | ✅ **Corrigé** | Validateur `validate_safe_raster_image` (`backend/apps/core/validators.py`) via Pillow (`PNG`, `JPG`, `WebP` <= 5 Mo, SVG rejeté) branché sur `User.avatar`, `Partner.logo` et `Testimonial.photo`. |
| **F-06** | **Moyenne** | Rate Limiting / Brute-force | ✅ **Corrigé** | `DEFAULT_THROTTLE_CLASSES` + quotas (`auth`, `otp`, `public_submit`) dans `settings.py`, `WriteOnlyScopedRateThrottle` sur les créations publiques, cooldown 30s + plafond 5 OTP/15min dans `ResendOTPView`, et `limit_req` Nginx dans `frontend/nginx.conf`. |
| **F-07** | **Moyenne** | JWT & Stockage Frontend | ✅ **Corrigé** | `AuthContext.tsx` et `api/client.ts` unifiés sur `authStorage.ts` (`sessionStorage` par défaut, `localStorage` uniquement si `remember_me=true`, synchronisation multi-onglets). |
| **F-08** | **Moyenne** | Logs & Notifications | ✅ **Corrigé** | `mask_email()` dans `notifications/transports/email.py` masque les adresses destinataires dans `journalctl` ; `CheckEmailView` protégé par le quota `auth`. |
| **F-09** | **Faible** | En-têtes HTTP & Nginx | ✅ **Corrigé** | `client_max_body_size 10M`, `server_tokens off`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` et isolation `/media/` ajoutés dans `frontend/nginx.conf`. |
| **F-10** | **Faible** | XSS & Surfaces tierces | ✅ **Corrigé** | `Content-Security-Policy` stricte ajoutée dans `frontend/nginx.conf` (compatible polices Google Fonts utilisées dans `index.html`). |

---

### Détail des failles (Preuves & Correctifs minimaux)

#### F-01 — IDOR & défaut de contrôle d'autorisation sur le suivi pédagogique et les binômes
- **Gravité :** Critique
- **Fichiers & lignes exacts :**
  - `backend/apps/matching/views.py` : lignes **10-25** (`PairingListCreateView` — `permission_classes = [permissions.IsAuthenticated]`, aucune restriction de rôle dans `perform_create`), lignes **54-75** (`LiaisonNoteListCreateView.perform_create` utilise `pairing_id` de l'URL sans vérifier que `request.user` appartient au binôme).
  - `backend/apps/sessions_track/views.py` : lignes **7-14** (`TutoringSessionListCreateView.perform_create` sans vérification d'appartenance au `pairing`), lignes **45-53** (`SessionReportCreateView.perform_create` sans vérification que `report.session.pairing` appartient à l'utilisateur).
  - `backend/apps/pedagogy/views.py` : lignes **97-115** (`LearningObjectiveListCreateView` et `LearningObjectiveDetailView` — aucun filtrage par `student__parent` ou `student__pairings__volunteer` ; tout utilisateur authentifié lit et modifie n'importe quel élève).
- **Scénario d'exploitation concret :**
  Un utilisateur connecté avec un simple compte parent ou visiteur peut appeler directement l'API REST avec l'identifiant d'un autre élève ou d'un autre binôme pour consulter ses objectifs pédagogiques, injecter une note dans son carnet de liaison ou créer un binôme/séance arbitraire.
- **Correctif minimal :**
  1. Sur `PairingListCreateView` : restreindre `POST` aux rôles `ADMIN`, `TECH`, `COORDINATOR` (via `IsAdminOrCoordinator` sur `POST`, ou vérification explicite dans `perform_create`).
  2. Sur `LiaisonNoteListCreateView.perform_create`, `TutoringSessionListCreateView.perform_create` et `SessionReportCreateView.perform_create` : vérifier que `request.user` est coordinateur/admin, le bénévole du binôme ou le parent de l'élève (sinon lever `PermissionDenied`).
  3. Sur `LearningObjectiveListCreateView` et `LearningObjectiveDetailView` : appliquer le même filtrage `get_queryset()` que dans `StudentListCreateView` (`parent=user`, `pairings__volunteer=user`, ou coordination/admin) et vérifier l'appartenance avant création.

---

#### F-02 — Création publique anonyme et publication immédiate (`AllowAny` sur `POST`)
- **Gravité :** Critique
- **Fichiers & lignes exacts :**
  - `backend/apps/volunteering/views.py` : lignes **81-102** (`PublicMissionListView` avec `permission_classes = [permissions.AllowAny]` sur `ListCreateAPIView`, créant directement une mission avec le `status` envoyé par le client, par défaut `OPEN`).
  - `backend/apps/cms/views.py` : lignes **104-121** (`TestimonialListView` avec `permission_classes = [permissions.AllowAny]` et `perform_create` qui force `serializer.save(is_published=True)`).
- **Scénario d'exploitation concret :**
  N'importe quel internaute non authentifié peut envoyer des requêtes `POST /api/volunteering/missions/` ou `POST /api/cms/testimonials/` pour publier instantanément du spam, du phishing ou du contenu malveillant sur la page d'accueil et la liste des missions officielles, tout en déclenchant l'envoi d'e-mails de confirmation et de notifications internes.
- **Correctif minimal :**
  - `TestimonialListView` : en `POST`, forcer `is_published=False` et `is_featured=False` (validation admin avant affichage public, comme pour `PartnerListView`), ou restreindre aux utilisateurs authentifiés.
  - `PublicMissionListView` : si la publication publique sans compte doit rester possible, forcer `status=PublicMission.Status.CLOSED` (ou ajouter un statut `PENDING` / modération) jusqu'à validation par un coordinateur/admin, et appliquer un throttle strict sur `POST`.

---

#### F-03 — Configuration Django de production trop permissive (`ALLOWED_HOSTS`, `CORS`, `SECRET_KEY`, HTTPS)
- **Gravité :** Élevée
- **Fichiers & lignes exacts :**
  - `backend/config/settings.py` :
    - Ligne **9** : `SECRET_KEY = os.environ.get('SECRET_KEY', 'django-insecure-...')` (pas d'erreur levée si `DEBUG=False` et `SECRET_KEY` absent).
    - Ligne **13** : `ALLOWED_HOSTS = ['*']` (ignore la variable `ALLOWED_HOSTS` de `.env.example` ligne 10).
    - Lignes **153-154** : `CORS_ALLOW_ALL_ORIGINS = True` et `CORS_ALLOW_CREDENTIALS = True`.
    - Absence des directives HTTPS Django (`SECURE_PROXY_SSL_HEADER`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SECURE_HSTS_SECONDS`) lorsque `DEBUG=False`.
- **Scénario d'exploitation concret :**
  1. `ALLOWED_HOSTS = ['*']` expose à l'empoisonnement de l'en-tête `Host` (ex. liens générés ou cache).
  2. `CORS_ALLOW_ALL_ORIGINS = True` autorise n'importe quel site web tiers à effectuer des requêtes cross-origin vers l'API.
  3. Si `.env` est mal chargé sur un déploiement, Django démarre silencieusement avec la `SECRET_KEY` publique du dépôt, permettant la falsification des jetons de session/CSRF.
- **Correctif minimal :**
  Dans `backend/config/settings.py` :
  - Lire `ALLOWED_HOSTS` depuis `os.environ.get('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')` quand `not DEBUG`.
  - Refuser de démarrer si `not DEBUG` et `SECRET_KEY` commence par `'django-insecure-'`.
  - Remplacer `CORS_ALLOW_ALL_ORIGINS = True` par `CORS_ALLOWED_ORIGINS = CSRF_TRUSTED_ORIGINS` (et `CORS_ALLOW_ALL_ORIGINS = DEBUG`).
  - Ajouter sous `if not DEBUG:` : `SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')`, `SESSION_COOKIE_SECURE = True`, `CSRF_COOKIE_SECURE = True`, `SECURE_CONTENT_TYPE_NOSNIFF = True`.

---

#### F-04 — Secret en clair dans `docker-compose.yml` et vérification SSH CI/CD
- **Gravité :** Élevée
- **Fichiers & lignes exacts :**
  - `docker-compose.yml` : lignes **14-15** (`SECRET_KEY=django-prod-secret-solidarite-comores-2026` et `ALLOWED_HOSTS=*` codés en dur dans Git).
  - `.github/workflows/main.yml` : ligne **72** (`ssh -o StrictHostKeyChecking=no` sans empreinte `known_hosts`).
- **Scénario d'exploitation concret :**
  Toute personne ayant accès en lecture au dépôt (ou à l'image/compose) connaît la `SECRET_KEY` utilisée si le projet est lancé via Docker Compose. Sur la CI, `StrictHostKeyChecking=no` ne détecte pas un changement de clé d'hôte SSH (attaque MitM sur le tunnel de déploiement).
- **Correctif minimal :**
  - Dans `docker-compose.yml`, remplacer les secrets en dur par `env_file: ./backend/.env`.
  - Dans `.github/workflows/main.yml`, stocker `SSH_KNOWN_HOSTS` en secret GitHub ou utiliser `ssh-keyscan` vérifié plutôt que `StrictHostKeyChecking=no`.

---

#### F-05 — Validation insuffisante des fichiers uploadés (`ImageField` & SVG)
- **Gravité :** Élevée
- **Fichiers & lignes exacts :**
  - `backend/apps/cms/models.py` : ligne **89** (`Testimonial.photo`) et lignes **161-166** (`Partner.logo` indiquant `PNG, JPG, WebP ou SVG`).
  - `backend/apps/cms/serializers.py` : lignes **35-54** (`TestimonialSerializer` n'a **aucune** validation sur `photo`) et lignes **89-92** (`PartnerSerializer.validate_logo` ne vérifie que la taille `<= 5 Mo`, pas le type de fichier).
  - `backend/apps/accounts/serializers.py` : lignes **153-156** (`UserSerializer.validate_avatar` ne vérifie que la taille `<= 5 Mo`, pas le format réel ni les extensions autorisées).
- **Scénario d'exploitation concret :**
  Un fichier SVG contenant du JavaScript embarqué ou un fichier non-image renommé peut être envoyé via `POST /api/cms/testimonials/` (ou sur un logo partenaire), puis servi directement par Nginx sous `/media/...` sur la même origine que l'application, pouvant exécuter du code dans le navigateur d'un visiteur ou administrateur ouvrant l'URL du média (Stored XSS).
- **Correctif minimal :**
  Créer un validateur partagé dans `apps/core/` vérifiant :
  1. Taille maximale (`5 Mo`).
  2. Extension autorisée strictement raster (`jpg`, `jpeg`, `png`, `webp`) — **interdire `.svg`** sur les uploads utilisateurs.
  3. Validation réelle de l'image via `Pillow` (`Image.open(file).verify()`) et ajout sur `TestimonialSerializer`, `PartnerSerializer` et `UserSerializer`.

---

#### F-06 — Absence de rate limiting (Django/DRF & Nginx) et renvoi OTP illimité
- **Gravité :** Moyenne
- **Fichiers & lignes exacts :**
  - `backend/config/settings.py` : lignes **126-135** (`REST_FRAMEWORK` ne définit ni `DEFAULT_THROTTLE_CLASSES` ni `DEFAULT_THROTTLE_RATES`).
  - `backend/apps/accounts/views.py` :
    - `CustomTokenObtainPairView` (lignes **140-187**), `PasswordResetRequestView` (lignes **484-510**), `ResendConfirmationView` (lignes **295-320**), `CheckEmailView` (lignes **466-481**) et `ResendOTPView` (lignes **405-443**) : aucun throttle DRF. En particulier, `ResendOTPView` régénère un code OTP sans limite du nombre de renvois.
  - `frontend/nginx.conf` : lignes **1-45** (aucune directive `limit_req_zone` / `limit_req`).
- **Scénario d'exploitation concret :**
  Un attaquant automatisé peut envoyer des milliers de requêtes par minute sur `/api/auth/login/`, `/api/auth/password-reset/`, `/api/auth/resend-otp/` ou `/api/cms/contact/`, provoquant soit une saturation du quota SMTP / OCI Email Delivery (ou blocage de réputation expéditeur), soit du credential stuffing / énumération d'adresses via `/api/auth/check-email/`.
- **Correctif minimal :**
  1. Ajouter `DEFAULT_THROTTLE_CLASSES` (`AnonRateThrottle`, `UserRateThrottle`, `ScopedRateThrottle`) dans `REST_FRAMEWORK` avec des quotas dédiés (ex. `auth`: `10/min`, `otp`: `5/min`) sur les vues d'authentification et formulaires publics.
  2. Sur `ResendOTPView` : bloquer après N renvois ou imposer un délai minimum (cooldown 60s) entre deux envois.
  3. Dans le Nginx de production (VPS), ajouter `limit_req_zone` sur `/api/auth/` et `/api/cms/contact/`.

---

#### F-07 — Tokens JWT stockés en `localStorage` et code de stockage auth dupliqué
- **Gravité :** Moyenne
- **Fichiers & lignes exacts :**
  - `frontend/src/api/client.ts` : lignes **14-15, 29, 34, 40-42** (`localStorage.getItem('access_token')`, `refresh_token`).
  - `frontend/src/context/AuthContext.tsx` : lignes **22-23, 52-55, 62-64** (stocke toujours dans `localStorage`).
  - `frontend/src/utils/authStorage.ts` : lignes **1-100** (implémente une gestion avancée `sessionStorage`/`localStorage` + `BroadcastChannel` qui n'est **pas** utilisée par `AuthContext.tsx` ni `api/client.ts`).
- **Scénario d'exploitation concret :**
  En cas de faille XSS (ou extension navigateur compromise), tout script exécuté sur le domaine peut lire `access_token` et `refresh_token` dans `localStorage` et usurper durablement la session (jusqu'à 7 jours avec *Se souvenir de moi*). De plus, le code mort/divergent dans `authStorage.ts` crée une confusion de maintenance.
- **Correctif minimal :**
  - À court terme sans refonte cookie `HttpOnly` : brancher `AuthContext.tsx` et `api/client.ts` sur `authStorage.ts` pour utiliser `sessionStorage` par défaut (et `localStorage` uniquement si « Se souvenir de moi » est coché), supprimer la duplication, et durcir les en-têtes CSP (voir F-09/F-10).
  - À moyen terme : migrer le `refresh_token` vers un cookie `HttpOnly; Secure; SameSite=Lax`.

---

#### F-08 — Journalisation d'adresses e-mail dans les logs et exposition via `LogsAuditTab`
- **Gravité :** Moyenne
- **Fichiers & lignes exacts :**
  - `backend/apps/core/notifications/transports/email.py` : ligne **72** (`logger.info("Notification e-mail envoyée de '%s' vers %s : '%s'", sender, valid_recipients, cleaned_subject)`).
  - `backend/apps/admin_dashboard/services.py` : lignes **244-295** (`read_logs` expose `journalctl`, `django.log`, `nginx_error`, `nginx_access` via `GET /api/admin-dashboard/logs/` aux rôles `ADMIN` et `TECH`).
  - `backend/apps/accounts/views.py` : lignes **466-481** (`CheckEmailView` révèle publiquement si une adresse e-mail possède un compte).
  - `backend/apps/core/notifications/domains/safeguarding.py` : lignes **29-34** (envoie vers `SAFEGUARDING_OFFICER_EMAIL` et le topic OCI ONS `safeguarding`).
- **Scénario d'exploitation concret :**
  1. Un bot interrogeant `POST /api/auth/check-email/` peut dresser la liste des comptes inscrits sur la plateforme.
  2. Les journaux système (`journalctl`) accessibles dans l'interface `LogsAuditTab` contiennent les adresses e-mail destinataires et les objets des e-mails (y compris e-mails de confirmation/reset/safeguarding).
  3. Côté OCI ONS : toute personne ajoutée comme abonné au topic `safeguarding` dans la console OCI recevra les alertes confidentielles (d'où la nécessité d'isoler strictement ce topic).
- **Correctif minimal :**
  - Masquer partiellement les adresses e-mail dans les logs (`n***@domaine.fr`) dans `transports/email.py`.
  - Protéger `CheckEmailView` par un throttle strict (ou le supprimer côté public).
  - Restreindre les permissions IAM OCI sur le topic `safeguarding` uniquement au référent Protection des Mineurs.

---

#### F-09 — Absence de limites de taille et d'en-têtes de sécurité dans Nginx
- **Gravité :** Faible
- **Fichiers & lignes exacts :**
  - `frontend/nginx.conf` : lignes **1-45** (absence de `client_max_body_size`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`).
  - Note : en production VPS sans Docker, la configuration Nginx réelle réside dans `/etc/nginx/sites-enabled/...` (hors dépôt).
- **Scénario d'exploitation concret :**
  Sans `X-Content-Type-Options: nosniff`, un navigateur ancien peut interpréter un fichier média ambigu comme du HTML/JS ; sans `X-Frame-Options: DENY` ou `frame-ancestors 'none'`, le site peut être intégré dans une iframe (clickjacking) ; sans `client_max_body_size`, des requêtes volumineuses atteignent inutilement Gunicorn.
- **Correctif minimal :**
  Ajouter dans `frontend/nginx.conf` et dans le vhost Nginx du VPS :
  `client_max_body_size 10M;`, `add_header X-Content-Type-Options "nosniff" always;`, `add_header X-Frame-Options "DENY" always;`, `add_header Referrer-Policy "strict-origin-when-cross-origin" always;`.

---

#### F-10 — Protection XSS Frontend & Politique CSP
- **Gravité :** Faible
- **Fichiers & lignes exacts :**
  - Vérifié dans `frontend/src/` : aucun `dangerouslySetInnerHTML`, `innerHTML` ou `eval(` détecté ; l'aperçu HTML des e-mails CMS dans `EmailCampaignStudio.tsx` ligne **490** utilise `<iframe sandbox="" srcDoc={...} />` (sandbox total sans `allow-scripts`, bonne pratique).
  - En revanche, `frontend/index.html` (lignes **1-43**) et `frontend/nginx.conf` ne définissent aucune `Content-Security-Policy`.
- **Scénario d'exploitation concret :**
  Si une dépendance tierce ou un futur composant venait à exécuter du JS non prévu, aucune CSP ne limiterait l'exfiltration réseau ou le chargement de scripts externes.
- **Correctif minimal :**
  Ajouter une CSP stricte au niveau Nginx (autorisant `'self'` et `fonts.googleapis.com`/`fonts.gstatic.com` utilisés dans `index.html`).

---

## Partie 3 — Ce qui est vérifié dans le code vs à contrôler sur le VPS OCI

| Élément | Vérifié dans le dépôt ? | Ce qu'il faut contrôler sur le VPS (`eu-paris-1`) |
| :--- | :--- | :--- |
| `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS` | **Oui (risque F-03)** : défauts permissifs dans `settings.py`. | Vérifier `backend/.env` : `DEBUG=False`, `SECRET_KEY` aléatoire 64+ car., `ALLOWED_HOSTS=jementore.fr,www.jementore.fr`. |
| Base PostgreSQL | **Oui** (`settings.py` lignes 76-92 : bascule sur `DB_PASSWORD`). | Vérifier que `DB_PASSWORD` est défini dans `backend/.env` et que PostgreSQL n'écoute que sur `127.0.0.1:5432` (Security List OCI fermée). |
| Clé privée API OCI & Topics ONS | **Oui** (`notifications/config.py` + `oci_ons.py`). | Vérifier `chmod 600` sur le fichier `.pem`, appartenance à l'utilisateur `ubuntu`, et que les abonnés au topic `OCI_TOPIC_SAFEGUARDING_OCID` sont strictement contrôlés. |
| SMTP OCI Email Delivery | **Oui** (`settings.py` + `.env.example`). | Vérifier `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` OCI dans `.env` et la validation SPF/DKIM/DMARC + Approved Senders sur `jementore.fr`. |
| Nginx HTTPS, TLS, Rate Limiting, Headers | **Non (hors dépôt pour le VPS)** — seul `frontend/nginx.conf` (Docker) est dans le repo. | Inspecter `/etc/nginx/sites-enabled/*` : certificat Certbot actif, redirection HTTP→HTTPS, `client_max_body_size`, `limit_req` sur `/api/auth/`, headers sécurité, et `/media/` servi sans exécution script. |
| Systemd & permissions `sudoers` | **Partiel** (`DEPLOYMENT_GUIDE.md` + `admin_dashboard/services.py` liste blanche `DEFAULT_SYSTEMD_SERVICES`). | Vérifier `/etc/sudoers.d/*` (`visudo`) pour confirmer que `ubuntu` ne dispose de `NOPASSWD` que sur `restart/reload` de `gunicorn`/`nginx` (jamais `ALL`). |
| Cron e-mails & rappels séances | **Oui** (`send_scheduled_celebration_emails` dans `apps/cms/` et `send_session_reminders` dans `apps/sessions_track/`). | Vérifier `crontab -l` et `/home/ubuntu/logs/cron_*.log` sur le VPS (procédure détaillée dans `DEPLOYMENT_GUIDE.md` section 5). |

### Commandes de contrôle rapide à exécuter sur le VPS
```bash
# 1. Vérifier les variables critiques de prod (sans afficher les secrets)
grep -E '^(DEBUG|ALLOWED_HOSTS|OCI_NOTIFICATIONS_ENABLED|EMAIL_BACKEND)=' /home/ubuntu/solidarite-educative-comores/backend/.env

# 2. Vérifier les permissions des secrets et de la clé OCI
ls -la /home/ubuntu/solidarite-educative-comores/backend/.env /etc/oci/

# 3. Vérifier l'écoute réseau (PostgreSQL et Gunicorn ne doivent écouter qu'en local)
ss -tulpn | grep -E '5432|8000|80|443'

# 4. Vérifier la config Nginx active et les en-têtes
sudo nginx -T | grep -E 'server_name|limit_req|client_max_body_size|X-Frame-Options|Content-Security-Policy'

# 5. Vérifier le contrôle Django de déploiement
cd /home/ubuntu/solidarite-educative-comores/backend && ../venv/bin/python manage.py check --deploy
```

---

## Partie 4 — Plan d'action livraison (Code corrigé ✅ / VPS à vérifier)

1. **Code applicatif (Terminé ✅ & testé dans le dépôt) :**
   - P0 résolu : permissions/IDOR (`matching`, `pedagogy`, `sessions_track`), modération `Testimonial` & `PublicMission`, durcissement `settings.py` (`DEBUG=False`), validation image Pillow + blocage SVG (`core/validators.py`).
   - P1 résolu : throttling DRF + cooldown `ResendOTPView` + `limit_req` Nginx, masquage PII dans les logs e-mail, nettoyage `docker-compose.yml` et SSH CI/CD.
   - P2 résolu : unification `AuthContext.tsx` / `api/client.ts` sur `authStorage.ts`, CSP & en-têtes Nginx, extraction `cms/services.py`, correction N+1 (`matching/services.py`, `volunteering/views.py`, `matching/views.py`) et lazy-loading des dashboards React.
2. **Avant ouverture publique sur le VPS OCI (`eu-paris-1`) :**
   - Exécuter les 5 commandes de contrôle de la Partie 3 en SSH (`backend/.env`, `chmod 600` OCI, `ss -tulpn`, `nginx -T`, `manage.py check --deploy`).
   - Planifier les deux tâches `cron` de production : `send_scheduled_celebration_emails` et `send_session_reminders` (voir `DEPLOYMENT_GUIDE.md` section 5).

---

## Partie 5 — Matrice de diagnostic (« Où chercher quand ça casse ? »)

| Symptôme | Couche probable | Fichier / Commande de contrôle | Preuve attendue |
| :--- | :--- | :--- | :--- |
| **`401 Unauthorized`** (ou boucle `/login`) | JWT / AuthContext / Horloge | `frontend/src/api/client.ts` (refresh `/auth/refresh/`), `backend/config/settings.py` (`SIMPLE_JWT`), `backend/apps/accounts/serializers.py` (`CustomTokenRefreshSerializer`) | Refresh token présent dans `localStorage` et non expiré (`session_max_exp`) ; horloge VPS synchronisée (`timedatectl`). |
| **`403 Forbidden`** | Permission DRF ou `email_verified=False` | `backend/apps/accounts/permissions.py`, `CustomTokenObtainPairView` (`accounts/views.py`), `RoleGuard` (`App.tsx`) | `user.role` correspond à l'action et `email_verified == True` en base. |
| **`400 Bad Request`** (avec détails champ) | Validation Serializer DRF | `backend/apps/<app>/serializers.py`, `backend/apps/core/exceptions.py` | Réponse JSON `{ detail, code: "VALIDATION_ERROR", errors: [...] }` indiquant le champ exact. |
| **`404 Not Found`** | Route Django/React ou objet absent | `backend/config/urls.py`, `backend/apps/<app>/urls.py`, `frontend/src/App.tsx`, Nginx `try_files` | Pour `/api/*` : réponse JSON `code: "NOT_FOUND"`. Pour une route SPA : `try_files $uri $uri/ /index.html;` actif dans Nginx. |
| **`500 Internal Server Error`** | Exception Python non gérée / DB | `backend/apps/core/exceptions.py` (génère `ERR-XXXXXXXX`), logs `journalctl -u gunicorn -n 100` ou onglet **Journaux & Audit** | Rechercher `ERR-XXXXXXXX` dans les logs Gunicorn pour obtenir la stacktrace exacte. |
| **`502` / `504` Bad Gateway / Timeout** | Gunicorn arrêté, socket/port ou worker bloqué | `sudo systemctl status gunicorn nginx` ; `ss -tulpn \| grep 8000` ; timeout Axios 30s (`client.ts`) | `gunicorn` actif sur `127.0.0.1:8000` ; Nginx pointe vers le bon upstream ; `ErrorToaster` masque le HTML 502. |
| **`503 Service Unavailable`** | Mode maintenance activé | `MaintenanceMiddleware` (`backend/apps/core/middleware.py`), `SiteStatus` en base ou fichier `maintenance.flag`, `./maintenance.sh status` | `SiteStatus.get_solo().maintenance_mode == False` et absence de `maintenance.flag` à la racine. |
| **Bug de données / affichage inattendu** | Fallback frontend, pagination DRF ou migration manquante | `extractResults()` (`client.ts`), `python manage.py showmigrations` | Toutes les migrations `[X]` appliquées ; liste API non vide et sans données mockées résiduelles. |
| **E-mail SMTP / OCI ONS non reçu** | `.env` SMTP, Approved Sender OCI ou topic ONS | `backend/apps/core/notifications/config.py`, `transports/email.py`, `transports/oci_ons.py`, logs du logger `notifications` | En test : `manage.py shell` → `publish_oci_notification('tech', 'Test', 'OK')` renvoie `True` ; `EMAIL_BACKEND` != `console` en prod. |

---

## Partie 6 — Audit anti-legacy (Top 10 des risques de maintenabilité)

| # | Risque | Preuve dans le dépôt | Impact | Plan d'action minimal (sans réécriture) |
| :--- | :--- | :--- | :--- | :--- |
| **L-01** | **Code auth dupliqué et partiellement mort** | `frontend/src/utils/authStorage.ts` implémente `sessionStorage`/`localStorage`/`BroadcastChannel`, mais `AuthContext.tsx` et `api/client.ts` utilisent directement `localStorage`. | Divergence de comportement (« Se souvenir de moi » vs onglet). | Brancher `AuthContext.tsx` et `api/client.ts` sur `authStorage.ts`. |
| **L-02** | **Composants frontend monolithiques (> 1 000 lignes)** | `CoordinatorDashboard.tsx` (1 918 lignes), `VolunteerDashboard.tsx` (1 845 lignes), `PublishMissionPage.tsx` (1 448 lignes), `CmsTab.tsx` (1 232 lignes), `MissionDetailPage.tsx` (1 137 lignes). | Évolutions risquées et tests unitaires complexes. | Extraire progressivement les sous-onglets/modales dans `components/` lors des prochaines modifications (comme fait pour `DonationsTab.tsx` et `AutomatedEmailsPanel.tsx`). |
| **L-03** | **Logique métier et agrégations dans les vues CMS** | `_build_impact_report_data()` dans `backend/apps/cms/views.py` (lignes 194-239) contient des chiffres planchers codés en dur (`max(total_students, 142)`, `95.2%`, `96.8%`, répartition 65/25/10). | Confusion entre métriques réelles de prod et valeurs de démo. | Déplacer le calcul dans `cms/services.py` et rendre les valeurs planchers configurables ou réelles en prod. |
| **L-04** | **Requêtes N+1 potentielles sur listes sérialisées** | `PairingListCreateView` (`matching/views.py`) sérialise `notes` (`LiaisonNoteSerializer`), `student_details`, `volunteer_details` sans `select_related`/`prefetch_related` ; `PublicMissionListView` fait `applications.count` par ligne (`PublicMissionSerializer`). | Ralentissement progressif avec la volumétrie. | Ajouter `.select_related(...)` / `.prefetch_related(...)` et `annotate(applications_count=Count('applications'))` sur les `queryset`. |
| **L-05** | **N+1 dans `calculate_match_suggestions`** | `backend/apps/matching/services.py` ligne 31 exécute `vol.subjects.values_list('id', flat=True)` dans la boucle `for vol in candidates` malgré `prefetch_related('subjects')`. | Requête SQL supplémentaire par bénévole vérifié. | Utiliser `{s.id for s in vol.subjects.all()}` qui exploite le prefetch déjà chargé. |
| **L-06** | **Données de démo résiduelles dans le frontend** | `MissionDetailPage.tsx` garde `DEMO_APPLICATIONS` / `DEMO_TESTIMONIALS`, `SponsorLogos.tsx` garde `DEFAULT_PARTNERS`. | Risque d'affichage de données fictives si un appel échoue. | Conserver uniquement des états vides propres en production (comme fait pour `PublicMissionsPage.tsx`). |
| **L-07** | **Fichier `STATICFILES_DIRS` pointant sur un dossier absent** | Warning systématique Django : `backend/static` n'existe pas (seul `staticfiles/` existe). | Bruit permanent dans les logs et `manage.py check`. | Créer `backend/static/.gitkeep` ou conditionner `STATICFILES_DIRS` à son existence. |
| **L-08** | **Bundle JS unique proche de 1 Mo** | Build Vite : `dist/assets/index-*.js` ~ `982 kB` (`227 kB` gzip) sans `React.lazy`. | Chargement initial plus lourd sur mobile (Comores). | Lazy-loader les dashboards (`AdminControlDashboard`, `CoordinatorDashboard`, `VolunteerDashboard`) avec `React.lazy` + `Suspense`. |
| **L-09** | **Répétition de listes de rôles dans les vues** | `['TECH', 'ADMIN', 'COORDINATOR']` répété manuellement dans `matching/views.py`, `pedagogy/views.py`, `sessions_track/views.py`, `cms/views.py`, `volunteering/views.py`. | Risque d'oubli d'un rôle lors d'un ajout ou d'une restriction. | Réutiliser les classes de `apps/accounts/permissions.py` (`IsAdminOrCoordinator`, `IsAdminOrTech`, `IsFinancialOfficer`). |
| **L-10** | **Couplage et présence du SDK `oci` hors env local** | `oci>=2.135.0` ajouté dans `requirements.txt`, mais absent du `venv` local actuel (import paresseux déjà géré dans `oci_ons.py`). | Si le déploiement oublie `pip install -r backend/requirements.txt`, OCI ONS reste muet (log warning). | Vérifier `pip install -r requirements.txt` dans la CI/CD (déjà présent ligne 92 de `.github/workflows/main.yml`) et tester `publish_oci_notification` après déploiement. |

---

## Partie 7 — Fiche de soutenance / explication orale (5 questions pièges)

1. **« Comment prouvez-vous que la plateforme ne s'effondre pas si le serveur SMTP ou Oracle OCI Notifications tombe en panne ? »**
   - *Réponse honnête :* Toutes les fonctions d'envoi sont encapsulées dans `@never_break` ([transports/base.py](backend/apps/core/notifications/transports/base.py)), les appels SMTP (`email.py`) et OCI ONS (`oci_ons.py`) attrapent leurs exceptions, journalisent dans le logger `notifications` et retournent `0` / `False` sans lever d'exception HTTP. En revanche, les envois restent **synchrones** dans la requête HTTP (pas encore de file Celery/RQ) : un timeout réseau ralentit la requête tant que la connexion n'a pas expiré.

2. **« Vos pop-ups CMS et campagnes d'anniversaire sont-ils vraiment découplés du frontend et sans risque de spam ? »**
   - *Réponse honnête :* Oui pour le découplage : les pop-ups viennent de `GET /api/core/popups/active/` et sont éditables uniquement dans Django Admin (`staff`/`admin`). Pour les e-mails automatiques (`AutomatedEmailRule`), toutes les règles sont `is_enabled=False` par défaut et protégées par la contrainte d'unicité `AutomatedEmailDispatchLog` (`rule`, `recipient_email`, `occurrence_key`). Point à mentionner : la commande `send_scheduled_celebration_emails` nécessite une ligne `cron` active sur le VPS pour s'exécuter chaque matin.

3. **« Votre authentification JWT en `localStorage` est-elle vulnérable au XSS ? »**
   - *Réponse honnête :* Oui, comme toute SPA stockant des JWT en `localStorage` (`AuthContext.tsx` / `client.ts`), un script XSS pourrait lire les jetons. Nous limitons ce risque en n'utilisant aucun `dangerouslySetInnerHTML`/`innerHTML`, en sandboxant les aperçus HTML CMS (`<iframe sandbox="">`), avec des access tokens courts (15 min), rotation + blacklist des refresh tokens, OTP sur nouvel appareil, et une page `authStorage.ts` prête à être raccordée avant migration éventuelle vers des cookies `HttpOnly`.

4. **« Où sont les plus gros risques de sécurité actuels dans l'API Django avant mise en production ? »**
   - *Réponse honnête :* Deux points précis vérifiés dans le code : (1) plusieurs vues de création/détail sur les binômes, séances et objectifs (`matching/views.py`, `sessions_track/views.py`, `pedagogy/views.py`) vérifient `IsAuthenticated` sans vérifier l'appartenance à l'élève ou au binôme (**F-01**), et (2) `TestimonialListView` publie immédiatement en `AllowAny` (**F-02**). Par ailleurs, `settings.py` garde des valeurs de repli permissives (`ALLOWED_HOSTS = ['*']`, `CORS_ALLOW_ALL_ORIGINS = True`) qu'il faut verrouiller quand `DEBUG=False` (**F-03**).

5. **« Comment enquêtez-vous en moins de 2 minutes si un utilisateur vous dit "J'ai une erreur sur le site" ? »**
   - *Réponse honnête :* Côté utilisateur, une panne API `500` affiche un toast professionnel avec un code de référence `ERR-XXXXXXXX` ([exceptions.py](backend/apps/core/exceptions.py)), et un crash React affiche un code `UI-XXXXXX` ([AppErrorBoundary.tsx](frontend/src/components/AppErrorBoundary.tsx)). Il suffit de rechercher ce `ERR-XXXXXXXX` dans `journalctl -u gunicorn` ou dans l'onglet **Journaux & Audit** du Centre de Contrôle pour retrouver la requête HTTP et la stacktrace exacte.

