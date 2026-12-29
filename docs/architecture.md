# Architecture & Conception UML — JeMentore (`solidarite-educative-comores`)

> **Date de mise à jour :** 29 décembre 2026  
> **Source de vérité :** Analyse directe du dépôt (`backend/`, `frontend/`, `docker-compose.yml`, `.github/workflows/main.yml`, `DEPLOYMENT_GUIDE.md`, `docs/gestion-territoriale.md`).  
> **Convention :** Tout élément marqué `[CIBLE]` ou `[VPS - hors dépôt]` correspond soit à une évolution recommandée non encore implémentée, soit à une brique d'infrastructure résidant sur le serveur OCI (`eu-paris-1`) hors du dépôt Git.

---

## 1. Diagramme de cas d'utilisation (Use Case)

> Mermaid ne propose pas de mot-clé UML `usecase` natif : ce diagramme utilise `flowchart LR` avec frontière système, acteurs externes et relations `<<include>>` / `<<extend>>`.

```mermaid
flowchart LR
    %% Acteurs
    VIS["👤 Visiteur\n(non connecté)"]
    FAM["👤 Élève / Famille\n(PARENT / TEACHER)"]
    MEN["👤 Mentor bénévole\n(VOLUNTEER)"]
    ADM["👤 Admin / Modérateur\n(ADMIN, COORDINATOR, TECH,\nSAFEGUARDING, FINANCIAL)"]
    OCI["⚙️ Système OCI\n(Email Delivery SMTP & ONS)"]

    subgraph SYS["Système JeMentore (React/Vite + Django REST Framework)"]
        direction TB

        subgraph AUTH["Authentification & Compte"]
            UC_LOGIN(["Se connecter\n(POST /api/auth/login/)"])
            UC_OTP(["Valider code OTP nouvel appareil\n(POST /api/auth/verify-otp/)"])
            UC_REG(["S'inscrire & confirmer e-mail\n(POST /api/auth/register/)"])
            UC_JWT(["Rafraîchir / révoquer JWT\n(/auth/refresh/, /logout-all/)"])
            UC_PROF(["Éditer profil & coordonnées par code\n(/auth/me/, /contact-change/*)"])
        end

        subgraph MENT["Parcours de Mentorat & Pédagogie"]
            UC_REQ(["Déposer une demande d'accompagnement\n(POST /api/pedagogy/requests/)"])
            UC_MISS_PUB(["Soumettre une mission (statut PENDING)\n(POST /api/volunteering/missions/)"])
            UC_APPLY(["Postuler à une mission ouverte\n(POST /api/volunteering/applications/)"])
            UC_MATCH(["Calculer suggestions & créer binôme\n(/matching/suggestions/, /pairings/)"])
            UC_SESS(["Planifier séance, bilan & carnet liaison\n(/sessions/, /reports/, /notes/)"])
            UC_REASS(["Demander / exécuter réattribution\n(/request-change/, /reassign/)"])
            UC_CERT(["Télécharger attestation PDF bénévole\n(GET /api/volunteering/certificate/pdf/)"])
        end

        subgraph FIN["Dons & Financement"]
            UC_DON(["Soumettre une promesse de don PLEDGED\n(POST /api/finance/donations/)"])
            UC_FIN_MGT(["Encaisser dons, gérer dépenses & campagnes\n(/api/finance/*)"])
        end

        subgraph CMS_POP["CMS, Pop-ups & Automatisations"]
            UC_POP_VIEW(["Consulter pop-ups actifs\n(GET /api/core/popups/active/)"])
            UC_POP_ADM(["Administrer AnnouncementPopup\n(Django Admin /admin/)"])
            UC_MOD(["Modérer missions, partenaires & avis\n(/volunteering/*, /cms/*/manage/)"])
            UC_CAMP(["Envoyer campagnes & règles auto e-mail\n(/cms/emails/*, /cms/automated-emails/*)"])
        end

        subgraph SAFE_OPS["Protection Mineurs, Ops & Notifications"]
            UC_SAFE(["Déposer un signalement confidentiel\n(POST /api/safeguarding/reports/)"])
            UC_SAFE_MGT(["Traiter signalements & alertes\n(/api/safeguarding/*)"])
            UC_OPS(["Superviser VPS, systemd, logs & maintenance\n(/api/admin-dashboard/*, /cms/status/)"])
            UC_NOTIF(["Expédier e-mails SMTP & alertes OCI ONS\n(apps/core/notifications/)"])
        end
    end

    %% Associations Visiteur
    VIS --> UC_REG
    VIS --> UC_LOGIN
    VIS --> UC_DON
    VIS --> UC_MISS_PUB
    VIS --> UC_POP_VIEW

    %% Associations Élève / Famille
    FAM --> UC_LOGIN
    FAM --> UC_PROF
    FAM --> UC_REQ
    FAM --> UC_SESS
    FAM --> UC_REASS
    FAM --> UC_SAFE
    FAM --> UC_POP_VIEW

    %% Associations Mentor
    MEN --> UC_LOGIN
    MEN --> UC_PROF
    MEN --> UC_APPLY
    MEN --> UC_SESS
    MEN --> UC_REASS
    MEN --> UC_CERT
    MEN --> UC_SAFE
    MEN --> UC_POP_VIEW

    %% Associations Admin / Modérateur / Référents
    ADM --> UC_LOGIN
    ADM --> UC_MATCH
    ADM --> UC_FIN_MGT
    ADM --> UC_POP_ADM
    ADM --> UC_MOD
    ADM --> UC_CAMP
    ADM --> UC_SAFE_MGT
    ADM --> UC_OPS

    %% Relations include / extend & système OCI
    UC_LOGIN -.->|"<<extend>> appareil inconnu"| UC_OTP
    UC_LOGIN -.->|"<<include>>"| UC_JWT
    UC_REQ -.->|"<<include>>"| UC_NOTIF
    UC_MATCH -.->|"<<include>>"| UC_NOTIF
    UC_SESS -.->|"<<extend>> difficultés signalées"| UC_NOTIF
    UC_SAFE -.->|"<<include>> alerte urgente"| UC_NOTIF
    UC_CAMP -.->|"<<include>>"| UC_NOTIF
    UC_NOTIF --> OCI
```

> **Précision vérifiée dans le code :** `PublicConfidentialReportCreateView` ([views.py](file:///Users/ismael/Library/Mobile%20Documents/com~apple~CloudDocs/Documents/Projets/Benevolat/backend/apps/safeguarding/views.py#L34-L40)) requiert `IsAuthenticated` (réservé aux membres connectés, non ouvert aux visiteurs anonymes). La page publique de transparence budgétaire n'est plus exposée (`/api/finance/transparency/` retourne 404).

---

## 2. Diagrammes de classes (Modèle de données & Couche Notifications)

### 2A. Modèle de données métier (`models.py`)

```mermaid
classDiagram
    direction TB

    class User {
        +int id
        +string email
        +string username
        +string role
        +string gender
        +date birth_date
        +string island
        +bool email_verified
        +bool is_verified
        +bool is_association_member
        +bool can_register_families
        +int created_by
        +bool safeguarding_signed
        +ImageField avatar
        +effective_avatar() str
    }

    class TrustedDevice {
        +int id
        +string device_id
        +string ip_address
        +datetime last_used_at
    }

    class LoginOTP {
        +uuid challenge_token
        +string code
        +string device_id
        +int attempts
        +datetime expires_at
        +datetime used_at
        +is_valid() bool
    }

    class EmailConfirmationToken {
        +uuid token
        +string device_id
        +datetime expires_at
        +datetime used_at
        +is_valid() bool
    }

    class ContactChangeRequest {
        +uuid challenge_token
        +string field
        +string new_value
        +string code
        +int attempts
        +datetime verified_at
    }

    class Subject {
        +int id
        +string name
        +string category
        +bool is_active
    }

    class Student {
        +int id
        +string anonymous_code
        +string first_name
        +string last_name
        +string school_year
        +string contact_phone_normalized
        +string dedup_key
        +string school_level
        +string grade
        +string island
        +int created_by
        +bool parental_consent_granted
    }

    class SupportRequest {
        +int id
        +string intake_channel
        +string urgency
        +string format_preference
        +string status
        +int created_by
        +text difficulties_description
    }

    class LearningObjective {
        +int id
        +string description
        +string status
        +date target_date
    }

    class VolunteerProfile {
        +int id
        +string levels_can_teach
        +int hours_per_week
        +string verification_status
        +bool is_available_for_new_student
    }

    class PublicMission {
        +int id
        +string title
        +string publisher_type
        +string status
        +int mentors_needed
        +string island
    }

    class MissionApplication {
        +int id
        +text motivation
        +string status
        +datetime created_at
    }

    class Pairing {
        +int id
        +string status
        +string weekly_frequency
        +date start_date
        +date end_date
        +text change_reason
    }

    class PairingHistory {
        +int id
        +string action
        +text comment
        +datetime timestamp
    }

    class LiaisonNote {
        +int id
        +text message
        +datetime created_at
    }

    class TutoringSession {
        +int id
        +string title
        +datetime scheduled_at
        +int duration_minutes
        +string mode
        +string status
        +datetime day_reminder_sent_at
        +datetime post_session_reminder_sent_at
    }

    class SessionReport {
        +int id
        +string attendance
        +int duration_actual_minutes
        +int understanding_level
        +json encountered_issues
        +json mentoring_positives
        +text improvement_suggestions
        +bool liaison_note_updated
        +string admin_follow_up_status
        +text admin_notes
    }

    class Alert {
        +int id
        +string alert_type
        +string severity
        +string title
        +bool is_resolved
    }

    class ConfidentialReport {
        +string report_number
        +string category
        +string status
        +text details
        +text investigation_log
    }

    class Donation {
        +int id
        +string donor_name
        +decimal amount
        +string currency
        +decimal amount_eur
        +string status
        +date received_at
    }

    class Expense {
        +int id
        +string title
        +string category
        +decimal amount_eur
        +date spent_at
    }

    class FinancialCampaign {
        +int id
        +string title
        +decimal target_amount_eur
        +bool is_active
    }

    class AnnouncementPopup {
        +int id
        +string title
        +text message
        +bool is_active
        +datetime start_at
        +datetime end_at
        +string target_audience
        +string frequency
        +int priority
        +datetime updated_at
        +get_active_for_user(user, now) QuerySet
    }

    class EmailCampaign {
        +int id
        +string category
        +string audience
        +string subject
        +string status
        +int sent_count
        +resolve_recipients(audience, custom) list
    }

    class AutomatedEmailRule {
        +string code
        +string trigger_type
        +bool is_enabled
        +int fixed_month
        +int fixed_day
        +date scheduled_date
    }

    class AutomatedEmailDispatchLog {
        +int id
        +string recipient_email
        +string occurrence_key
        +datetime sent_at
    }

    class AdminAuditLog {
        +int id
        +string action
        +string target
        +string status
        +string ip_address
        +datetime created_at
    }

    User "1" --> "0..*" TrustedDevice : trusted_devices
    User "1" --> "0..*" LoginOTP : login_otps
    User "1" --> "0..*" EmailConfirmationToken : email_tokens
    User "1" --> "0..*" ContactChangeRequest : contact_change_requests
    User "1" --> "0..1" VolunteerProfile : volunteer_profile
    User "1" --> "0..*" Student : students
    User "1" --> "0..*" SupportRequest : submitted_requests
    User "1" --> "0..*" Pairing : volunteer_pairings / coordinated_pairings
    User "1" --> "0..*" MissionApplication : applications
    User "1" --> "0..*" PublicMission : created_missions
    User "1" --> "0..*" LiaisonNote : liaison_notes
    User "1" --> "0..*" Expense : verified_by
    User "1" --> "0..*" AdminAuditLog : admin_audit_logs
    User "1" --> "0..*" SessionReport : admin_reviewed_by

    Student "1" --> "0..*" SupportRequest : requests
    Student "1" --> "0..*" LearningObjective : learning_objectives
    Student "1" --> "0..*" Pairing : pairings
    Student "1" --> "0..*" Alert : alerts

    Subject "1..*" -- "0..*" SupportRequest : subjects
    Subject "1..*" -- "0..*" VolunteerProfile : subjects
    Subject "1" --> "0..*" PublicMission : subject
    Subject "1" --> "0..*" Pairing : subject
    Subject "1" --> "0..*" LearningObjective : subject

    SupportRequest "0..1" --> "0..*" PublicMission : public_missions
    SupportRequest "0..1" --> "0..*" Pairing : resulting_pairings
    PublicMission "1" --> "0..*" MissionApplication : applications

    Pairing "1" --> "0..*" PairingHistory : history
    Pairing "1" --> "0..*" LiaisonNote : notes
    Pairing "1" --> "0..*" TutoringSession : sessions
    Pairing "0..1" --> "0..*" Alert : alerts
    TutoringSession "1" --> "0..1" SessionReport : report

    AutomatedEmailRule "1" --> "0..*" AutomatedEmailDispatchLog : dispatch_logs
```

### 2B. Couche Notifications & Pop-ups (Implémentation réelle vs `[CIBLE]`)

Dans le dépôt actuel, la couche notifications (`backend/apps/core/notifications/`) est structurée en **modules fonctionnels** exposés via la façade rétrocompatible `apps/core/emails.py`, et non via une hiérarchie de classes OO. Le diagramme ci-dessous distingue explicitement l'existant vérifié de la cible orientée objet `[CIBLE]`.

```mermaid
classDiagram
    direction LR

    class EmailsFacade {
        <<Facade emails_py>>
        +send_login_otp_email(...)
        +send_pairing_welcome_notification(...)
        +send_safeguarding_alert_notification(...)
        +publish_oci_notification(...)
    }

    class NotificationsDispatcher {
        <<Module dispatcher_py>>
        +notify_internal(channel, subject, recipient_emails, spec, oci_title, oci_body) int
    }

    class EmailTransport {
        <<Module email_py>>
        +mask_email(address) str
        +attach_html_with_logo(email_msg, html)
        +send_email_message(...) int
        +send_templated_email(...) int
        +send_bcc_batch_email(...) int
    }

    class OciOnsTransport {
        <<Module oci_ons_py>>
        +publish_oci_notification(channel, title, body, topic_ocid) bool
        -_create_ons_client(auth_config)
    }

    class ActiveAnnouncementPopupListView {
        <<DRF ListAPIView>>
        +get_queryset() QuerySet~AnnouncementPopup~
    }

    class AnnouncementPopupModel {
        <<Django Model>>
        +resolve_audiences_for_user(user) list
        +get_active_for_user(user, now) QuerySet
    }

    class BaseNotifier_CIBLE {
        <<Interface CIBLE>>
        +send(channel, subject, recipients, payload)* bool
    }

    class NotificationDispatcher_CIBLE {
        <<Class CIBLE>>
        -notifiers: list~BaseNotifier_CIBLE~
        +dispatch(event)
    }

    class SmtpEmailNotifier_CIBLE {
        <<Class CIBLE>>
        +send(...) bool
    }

    class OciOnsNotifier_CIBLE {
        <<Class CIBLE>>
        +send(...) bool
    }

    EmailsFacade --> NotificationsDispatcher : délègue alertes internes
    EmailsFacade --> EmailTransport : délègue mails utilisateurs
    NotificationsDispatcher --> EmailTransport : send_templated_email()
    NotificationsDispatcher --> OciOnsTransport : publish_oci_notification()
    ActiveAnnouncementPopupListView --> AnnouncementPopupModel : get_active_for_user()

    NotificationDispatcher_CIBLE --> BaseNotifier_CIBLE : "[CIBLE] orchestre"
    SmtpEmailNotifier_CIBLE ..|> BaseNotifier_CIBLE
    OciOnsNotifier_CIBLE ..|> BaseNotifier_CIBLE
```

---

## 3. Diagrammes de séquence (Flux critiques de bout en bout)

### Flux 1 — Authentification JWT (Login + OTP nouvel appareil + accès route protégée + refresh)

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant UI as React (LoginPage / AuthContext)
    participant API as Axios (api/client.ts)
    participant AUTH as DRF accounts/views.py
    participant DB as PostgreSQL / SQLite
    participant SMTP as SMTP / OCI Email Delivery

    U->>UI: Saisit email, mot de passe, remember_me
    UI->>API: POST /api/auth/login/ (+ device_id)
    API->>AUTH: CustomTokenObtainPairView.post()
    AUTH->>DB: Vérifie identifiants + user.email_verified
    alt email_verified == False
        AUTH-->>UI: 403 {code: "EMAIL_NOT_VERIFIED"}
    else Appareil présent dans TrustedDevice
        AUTH->>DB: MAJ last_used_at / IP
        AUTH-->>UI: 200 {access, refresh, remember_me, user}
    else Nouvel appareil
        AUTH->>DB: Crée LoginOTP (6 chiffres, ttl configurable)
        AUTH->>SMTP: send_login_otp_email()
        AUTH-->>UI: 200 {otp_required: true, otp_token}
        U->>UI: Saisit le code OTP à 6 chiffres
        UI->>API: POST /api/auth/verify-otp/
        API->>AUTH: VerifyOTPView.post()
        AUTH->>DB: Valide LoginOTP + crée TrustedDevice
        AUTH-->>UI: 200 {access, refresh, remember_me, user}
    end

    UI->>UI: saveAuthSession() (sessionStorage par défaut, localStorage si remember_me)
    UI->>API: GET /api/matching/pairings/ (Header Bearer access)
    API->>AUTH: JWTAuthentication vérifie signature & exp
    alt Token expiré (401)
        API->>AUTH: POST /api/auth/refresh/ {refresh}
        AUTH->>DB: Rotation + Blacklist ancien refresh token
        AUTH-->>API: 200 {access, refresh}
        API->>API: updateTokens() puis rejoue la requête
    end
    API-->>UI: 200 Données protégées
```

### Flux 2 — Soumission d'une demande d'accompagnement, matching & double canal SMTP / OCI ONS

```mermaid
sequenceDiagram
    autonumber
    actor P as Parent / Famille
    actor C as Coordinateur
    participant UI as React (RequestSupport / CoordinatorDashboard)
    participant PED as DRF pedagogy/views.py
    participant MAT as DRF matching/views.py
    participant NOTIF as notifications/dispatcher.py
    participant DB as PostgreSQL / SQLite
    participant SMTP as SMTP (OCI Email Delivery)
    participant ONS as OCI Notifications (ONS)

    %% Étape A : Dépôt de la demande
    P->>UI: Soumet le formulaire /demande-soutien
    UI->>PED: POST /api/pedagogy/requests/
    PED->>DB: Enregistre SupportRequest (status=PENDING)
    PED->>NOTIF: send_support_request_confirmation(req)
    NOTIF->>SMTP: send_templated_email() -> E-mail confirmation Parent
    NOTIF->>NOTIF: notify_internal('coordination', ...)
    par Canal E-mail équipe
        NOTIF->>SMTP: send_templated_email() -> EMAIL_TO_COORDINATION
    and Canal Topic OCI ONS (si OCI_NOTIFICATIONS_ENABLED=True)
        NOTIF->>ONS: publish_oci_notification('coordination') -> OCI_TOPIC_COORDINATION_OCID
    end
    PED-->>UI: 201 Created

    %% Étape B : Suggestion et création du binôme
    C->>UI: Ouvre l'espace Coordination
    UI->>MAT: GET /api/matching/suggestions/{request_id}/
    MAT->>DB: calculate_match_suggestions() (matières, niveau, île, heures)
    MAT-->>UI: 200 Liste scorée des mentors éligibles
    C->>UI: Valide le mentor choisi
    UI->>MAT: POST /api/matching/pairings/ (IsAdminOrCoordinator)
    MAT->>DB: Crée Pairing + MAJ SupportRequest=MATCHED + PairingHistory
    MAT->>SMTP: send_pairing_welcome_notification(pairing) -> Bénévole + Parent
    MAT-->>UI: 201 Binôme créé
```

> **Variant Guichet / Import massif (`pedagogy/intake.py`, `pedagogy/normalization.py`) :**
> Un coordinateur, admin ou bénévole habilité (`can_register_families=True`) peut enregistrer une famille venue au bureau ou appelée au téléphone via `POST /api/pedagogy/intake/` (ou importer un lot CSV/JSON via `POST /api/pedagogy/intake/import/`) depuis `FamilyStudentIntakeModal`. L'opérateur est tracé dans `created_by`, le dédoublonnage s'appuie sur `dedup_key = téléphone normalisé + nom/prénom élève + année scolaire`, et les notifications d'accueil restent désactivées par défaut sur l'import (`send_welcome_notifications=False`) pour éviter tout envoi en rafale.

### Flux 3 — Affichage et persistance d'un pop-up CMS (`AnnouncementPopup`)

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur / Visiteur
    participant LAY as React Layout.tsx
    participant POP as AnnouncementPopup.tsx
    participant STORE as localStorage / sessionStorage
    participant API as DRF core/views.py
    participant DB as PostgreSQL / SQLite

    LAY->>POP: Monte dans le layout principal
    POP->>API: GET /api/core/popups/active/ (Header X-Silent-Error: 1)
    API->>DB: AnnouncementPopup.get_active_for_user(request.user)
    Note over DB: Filtre is_active=True, start_at <= now <= end_at,<br/>audience selon rôle, tri -priority, -updated_at
    alt API en erreur / timeout
        API-->>POP: Erreur réseau / 5xx
        POP->>POP: catch silencieux -> popups=[] (ne bloque pas le rendu)
    else Pop-ups actifs retournés
        API-->>POP: 200 [{id, title, message, frequency, updated_at, ...}]
        POP->>STORE: Vérifie clé jm_popup_dismissed_{id}_{updated_at}
        Note over POP,STORE: frequency='once' -> localStorage<br/>frequency='session' -> sessionStorage<br/>frequency='always' -> jamais persisté
        alt Déjà fermé pour cette version (id + updated_at)
            POP-->>U: Aucun modal affiché
        else Non fermé ou texte mis à jour (nouvel updated_at)
            POP-->>U: Affiche modal accessible (role="dialog", aria-modal="true")
            U->>POP: Appuie sur Escape ou clique Fermer / CTA
            POP->>STORE: Écrit "1" sous jm_popup_dismissed_{id}_{updated_at}
            POP-->>U: Ferme le dialogue
        end
    end
```

---

## 4. Diagramme de déploiement (Infrastructure OCI `eu-paris-1`)

```mermaid
flowchart TB
    CLIENT["🌐 Navigateur Utilisateur\n(Desktop / Mobile)"]
    DNS["🌍 DNS Public\njementore.fr / www.jementore.fr"]

    subgraph OCI_VCN["Oracle Cloud Infrastructure — Région eu-paris-1"]
        SL["🛡️ OCI Security List / NSG\n[VPS - hors dépôt] Ports 80, 443, 22"]

        subgraph VPS["VPS Ubuntu Linux (Compute OCI)"]
            FW["🧱 UFW + Fail2ban\n[VPS - hors dépôt]"]
            NGINX["🔀 Nginx Reverse Proxy\nHTTPS/TLS Certbot [VPS]\nlimit_req auth_limit, client_max_body_size 10M,\nHeaders sécurité & CSP (frontend/nginx.conf)"]
            DIST["📦 Frontend Build\nfrontend/dist/ (React 18 + Vite)"]
            MEDIA["🖼️ Fichiers Médias\nbackend/media/ (avatars, partners, testimonials)"]
            GUNICORN["⚙️ Gunicorn (config.wsgi:application)\n127.0.0.1:8000 (service systemd)"]
            DJANGO["🐍 Django 4.2 + DRF + WhiteNoise\nMaintenanceMiddleware + JWT + Throttling"]
            PG[("🐘 PostgreSQL 16\n127.0.0.1:5432 [VPS]\n(SQLite en dev si DB_PASSWORD vide)")]
            CRON["⏱️ Cron / Manage commands\n[VPS à planifier]\nsend_scheduled_celebration_emails\nsend_session_reminders"]
        end

        subgraph OCI_EXT["Services Managés OCI"]
            SMTP["📧 OCI Email Delivery (SMTP)\nsmtp.email.eu-paris-1.oci.oraclecloud.com:587"]
            ONS["🔔 OCI Notifications (ONS)\nTopics : tech, safeguarding, coordination, admin"]
        end
    end

    CLIENT -->|HTTPS 443| DNS
    DNS --> SL
    SL --> FW
    FW --> NGINX
    NGINX -->|"/ -> SPA statique"| DIST
    NGINX -->|"/media/* (nosniff, CSP none)"| MEDIA
    NGINX -->|"/api/* et /admin/"| GUNICORN
    GUNICORN --> DJANGO
    DJANGO -->|SQL local| PG
    CRON -->|"manage.py"| DJANGO
    DJANGO -->|TLS 587| SMTP
    DJANGO -->|"HTTPS REST (SDK oci)"| ONS
```

### Planification `cron` sur le VPS
- `send_scheduled_celebration_emails` : 1× / jour (`0 5 * * *` UTC = `08h00` `Indian/Comoro`) avec `flock -n` — idempotent via `AutomatedEmailDispatchLog`.
- `send_session_reminders` : toutes les 15 min (`*/15 * * * *`) avec `flock -n` — idempotent via `day_reminder_sent_at` et `post_session_reminder_sent_at` sur `TutoringSession`.
- Procédure détaillée (`--dry-run`, `crontab`, `flock`, logs) : voir [DEPLOYMENT_GUIDE.md](../DEPLOYMENT_GUIDE.md#5-tâches-planifiées-cron--e-mails--rappels-automatiques).

---

## 5. Diagramme de composants (Architecture logique)

```mermaid
flowchart TB
    subgraph FE["Frontend React 18 + TypeScript + Vite (frontend/src/)"]
        FE_ROUTER["App.tsx + RoleGuard + React.lazy\n(Pages publiques & Dashboards)"]
        FE_AUTH["AuthContext.tsx + authStorage.ts\n(sessionStorage / localStorage + BroadcastChannel)"]
        FE_ERR["errorBus.ts + ErrorToaster.tsx + AppErrorBoundary.tsx"]
        FE_HTTP["api/client.ts (Axios)\nInjection Bearer, refresh 401, maintenance 503"]
        FE_POP["AnnouncementPopup.tsx"]

        FE_ROUTER --> FE_AUTH
        FE_ROUTER --> FE_POP
        FE_AUTH --> FE_HTTP
        FE_POP --> FE_HTTP
        FE_HTTP --> FE_ERR
    end

    subgraph API["Couche API DRF (backend/config/ & apps/*/views.py)"]
        URL_ROOT["config/urls.py + handlers JSON 404/500"]
        MW["core/middleware.py\n(MaintenanceMiddleware HTTP 503)"]
        PERMS["accounts/permissions.py & territories/permissions.py\n(IsAdminOrTech, IsAdminOrCoordinator,\nIsSafeguardingOfficer, IsFinancialOfficer, Scoping 403)"]
        GUARDS["core/exceptions.py (ERR-XXXX),\ncore/validators.py (Pillow), core/throttling.py,\nterritories/scoping.py (Origine vérifiée)"]
        VIEWS["Vues & Serializers DRF\n(accounts, territories, pedagogy, volunteering, matching,\nsessions_track, safeguarding, finance, cms, core, admin_dashboard)"]

        URL_ROOT --> MW
        MW --> VIEWS
        VIEWS --> PERMS
        VIEWS --> GUARDS
    end

    subgraph BIZ["Couche Services, PDF & Notifications"]
        SVC_MATCH["matching/services.py\n(Scoring suggestions binômes)"]
        SVC_CMS["cms/services.py & cms/automation.py\n(Rapport d'impact, règles anniversaires/fêtes)"]
        SVC_SESS["sessions_track/reminders.py\n(Rappels Jour J & post-séance)"]
        SVC_ADM["admin_dashboard/services.py\n(psutil, systemctl whitelist, logs, audit)"]
        SVC_PDF["core/pdf.py\n(Rapport d'impact & attestation bénévole)"]
        NOTIF_MOD["core/emails.py -> core/notifications/\n(config, formatting, rendering, dispatcher, transports)"]
    end

    subgraph DATA["Persistance & Systèmes Externes"]
        ORM[("ORM Django -> PostgreSQL / SQLite")]
        EXT_SMTP["SMTP / OCI Email Delivery"]
        EXT_ONS["OCI Notifications (ONS)"]
        OS_SYS["systemd / journalctl / Nginx logs"]
    end

    FE_HTTP -->|"/api/* JSON / Multipart"| URL_ROOT
    VIEWS --> SVC_MATCH
    VIEWS --> SVC_CMS
    VIEWS --> SVC_ADM
    VIEWS --> SVC_PDF
    VIEWS --> NOTIF_MOD
    SVC_SESS --> NOTIF_MOD
    SVC_CMS --> NOTIF_MOD
    VIEWS --> ORM
    SVC_MATCH --> ORM
    SVC_CMS --> ORM
    SVC_SESS --> ORM
    SVC_ADM --> ORM
    SVC_ADM --> OS_SYS
    NOTIF_MOD --> EXT_SMTP
    NOTIF_MOD --> EXT_ONS
```

---

## 6. Synthèse conception & anti-legacy — Top 5 des problèmes détectés dans le dépôt

| # | Problème de conception vérifié | Preuve exacte dans le dépôt | Impact | Correction minimale recommandée (sans réécriture) |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Composants et vues monolithiques mêlant UI/HTTP et logique métier** | `CoordinatorDashboard.tsx` (1 929 lignes), `VolunteerDashboard.tsx` (2 020 lignes), `PublishMissionPage.tsx` (1 452 lignes), `CmsTab.tsx` (1 232 lignes) ; côté backend `accounts/views.py` (927 lignes contenant `_issue_tokens_for_user`, `_revoke_all_user_tokens`, `_normalize_phone_number`). | Difficulté à relire, tester et faire évoluer un écran ou une règle auth sans effet de bord. | Découper les dashboards par sous-onglets dans `components/` (sur le modèle de `SessionFeedbackTab.tsx`) et extraire les helpers auth/tokens vers `backend/apps/accounts/services.py`. |
| **2** | **Envois SMTP et OCI ONS synchrones dans le cycle requête/réponse HTTP** | `RegisterView`, `PairingListCreateView`, `ManageEmailCampaignSendView`, `PublicConfidentialReportCreateView` appellent directement `send_templated_email` et `publish_oci_notification` dans `perform_create` / `post`. | Latence utilisateur et blocage des workers Gunicorn si le relais SMTP OCI ou l'API ONS ralentit. | Placer une file asynchrone légère (`django-q2` ou `Celery/RQ` `[CIBLE]`) derrière `notifications/dispatcher.py` et `transports/email.py` en conservant `@never_break`. |
| **3** | **Couche notifications procédurale sans interface transport unifiée** | `backend/apps/core/notifications/dispatcher.py` appelle directement deux fonctions (`send_templated_email` et `publish_oci_notification`), et `core/emails.py` réexporte ~45 fonctions pour compatibilité ascendante. | L'ajout d'un futur canal (ex. SMS/WhatsApp) nécessite de modifier `dispatcher.py` et multiplie les points d'entrée. | Introduire une interface `BaseNotifier` (`Protocol`/`ABC`) + registre de canaux dans `NotificationDispatcher` `[CIBLE]` tout en gardant la façade `emails.py` intacte. |
| **4** | **Répétition de helpers de rôles et sérialiseurs `fields = '__all__'`** | Helpers redondants `_is_coordinator_or_admin`, `_is_mission_manager`, `_is_cms_manager` dans `matching/views.py`, `sessions_track/views.py`, `volunteering/views.py`, `cms/views.py` ; `fields = '__all__'` dans `cms/serializers.py` et `pedagogy/serializers.py` (`LearningObjectiveSerializer`). | Risque d'incohérence si un rôle est ajouté/modifié ou si un champ interne est ajouté à un modèle exposé par `__all__`. | Centraliser un helper générique `has_any_role(user, ...)` dans `apps/accounts/permissions.py` et remplacer `fields = '__all__'` par des tuples/listes explicites. |
| **5** | **Données de démonstration résiduelles et seuils planchers codés en dur** | `BeneficiaryTestimonials.tsx` (`DEFAULT_TESTIMONIALS`), `SponsorLogos.tsx` (`DEFAULT_PARTNERS`), `MissionDetailPage.tsx` (`DEMO_TESTIMONIALS`), `HomePage.tsx` (`FALLBACK_TESTIMONIALS`), et `cms/services.py` (`max(total_students, 142)`, `95.2%`, `96.8%`, répartition 65/25/10). | Confusion possible entre données réelles de production et données de démonstration lors de l'audit ou si l'API renvoie une liste vide. | Déplacer les métriques planchers/historiques dans un paramètre éditable (`SiteSettings` / `KeyMetric`) et n'afficher côté frontend que les données API réelles avec un état vide propre. |
