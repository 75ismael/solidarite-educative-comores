# JeMentore — Solidarité Éducative Comores

Plateforme associative solidaire de mentorat et d'accompagnement scolaire pour les élèves des Comores (coordination assurée par le Bureau, aux Comores et dans la diaspora), composée d'un **Backend REST Django + Centre de Contrôle système** et d'un **Frontend React optimisé pour connexions faibles**.

* **Production** : [https://jementore.fr](https://jementore.fr)
* **Hébergement** : Oracle Cloud Infrastructure (OCI), région `eu-paris-1`
* **Dépôt** : `solidarite-educative-comores`

---

## Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12, Django 4.2 LTS, Django REST Framework (DRF), SimpleJWT |
| **Base de données** | PostgreSQL 16 (production, écoute locale uniquement) / SQLite (développement local) |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS |
| **Serveur / Proxy** | Ubuntu Linux, Nginx (HTTPS / Certbot, CSP, `limit_req`), Gunicorn (`systemd`), WhiteNoise |
| **Sécurité** | UFW, Fail2ban (`sshd`), JWT + OTP nouvel appareil, throttling DRF, contrôle d'accès RBAC, validation images Pillow |
| **Notifications** | SMTP / OCI Email Delivery (utilisateurs) + OCI Notifications / ONS (alertes internes par topic) |
| **Automatisation** | `cron` + `flock` (rappels de séances et célébrations/anniversaires opt-in) |

---

## Démarrage Rapide (Environnement local)

### Prérequis
* Python 3.12+
* Node.js 18+ (20 recommandé) et `npm`
* PostgreSQL 16 (ou SQLite par défaut en local lorsque `DB_PASSWORD` est vide)

Tu peux lancer les deux serveurs en une commande via `./start_dev.sh` (crée `backend/venv` si absent, applique les migrations, charge les données de démo et démarre Django + Vite), ou manuellement dans deux terminaux :

### 1. Lancer le Backend Django (API & Admin)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Renseigner les variables locales si besoin (SECRET_KEY, DB, SMTP, OCI...)

python manage.py migrate
python manage.py check
python manage.py runserver 8000
```
- **API REST** : `http://127.0.0.1:8000/api/`
- **Django Admin** : `http://127.0.0.1:8000/admin/`

### 2. Lancer le Frontend React (Vite)

Dans un second terminal :

```bash
cd frontend
npm install
npm run dev
```
- **Application web & CMS** : `http://localhost:5173/`

### 3. Lancer les tests et vérifier le build

```bash
# Backend (ensemble des tests Django, identique à la CI)
cd backend && venv/bin/python manage.py test

# Frontend (tests Vitest + vérification TypeScript + build Vite)
cd frontend && npm test && npm run build
```

---

## Rôles et Portails

| Rôle | Code | Portail / Accès |
| :--- | :--- | :--- |
| **Administrateur (National)** | `ADMIN` | Centre de Contrôle A à Z (`/dashboard`, `/admin-control`) + onglet `Territoires & Bureaux`, `/coordination` & `/admin/` |
| **Équipe Technique** | `TECH` | Centre de Contrôle A à Z (`/dashboard`, `/admin-control`) : serveur, services `systemd`, logs, maintenance |
| **Responsable Insulaire** | `ISLAND_MANAGER` | Bureau Insulaire (`/dashboard`) : supervision des villes, dossiers et bureaux municipaux de son île |
| **Responsable Municipal** | `CITY_MANAGER` | Bureau Municipal (`/dashboard`) : élèves, mentors, validations et rapports de sa ville d'origine |
| **Coordinateur** | `COORDINATOR` | Espace Coordination (`/dashboard`, `/coordination`) : demandes, vivier avec tiroir latéral, matching inter-territoires, alertes |
| **Bénévole / Mentor** | `VOLUNTEER` | Portail Mentor : binômes, calendrier des séances, comptes rendus |
| **Élève** | `STUDENT` | Espace Élève (`/dashboard`) : profil, mentor affecté et suivi de parcours |
| **Parent / Enseignant** | `PARENT` / `TEACHER` | Espace Famille : suivi des élèves, séances et objectifs pédagogiques |
| **Protection Mineurs** | `SAFEGUARDING_OFFICER` | Espace Protection (`/dashboard`) : traitement confidentiel des signalements (`SIG-XXXXXX`) |
| **Responsable Financier** | `FINANCIAL_OFFICER` | Espace Finances (`/dashboard`) : gestion interne des dons (`/faire-un-don` public en promesse), dépenses et campagnes |

---

## Fonctionnalités Clés

- **Sécurité & Authentification JWT** : confirmation d'e-mail, vérification par code OTP à 6 chiffres sur nouvel appareil (`TrustedDevice`), rotation et révocation globale des jetons (`logout-all`).
- **Centre de Contrôle Admin & Technique (`A à Z`)** :
  - Supervision serveur (CPU, RAM, disque, latence BDD, uptime) et redémarrage/rechargement sécurisé des services `systemd` (`gunicorn`, `nginx`, `postgresql`, `benevolat`).
  - Explorateur de journaux (`journalctl`, Django, Nginx) et journal d'audit persistant (`AdminAuditLog`).
  - Gestion complète des comptes/rôles (dont le statut de membre adhérent `is_association_member`) et CRUD complet du CMS en base de données (`SiteSettings` pour les sections de l'accueil et liens globaux, `HeroSlide` pour le diaporama multi-photos, `BoardMember` pour le Bureau de l'association, `Partner` avec téléversement de logo, `EmailCampaign` pour le Studio E-mails multi-catégories, articles, pages, indicateurs illustrés, témoignages, FAQ, jalons, messages de contact).
  - Mode maintenance activable en un clic (`SiteStatus`) avec notifications e-mail optionnelles en BCC, page `/maintenance` plein écran à engrenages animés et rechargement automatique des navigateurs.
- **Gouvernance Territoriale à 3 niveaux (National / Insulaire / Municipal)** : couverture des trois îles (*Ngazidja*, *Ndzuwani*, *Mwali*), distinction entre **ville d'origine vérifiée** et **résidence actuelle**, cloisonnement API strict (`apps/territories/scoping.py`, `HTTP 403` hors ressort), matching intra-ville ou inter-territoires traçable, rattachement progressif des anciens dossiers et rapports municipaux vers les bureaux insulaires (voir [`docs/gestion-territoriale.md`](docs/gestion-territoriale.md)).
- **Identité visuelle & Site vitrine CMS (100 % en base de données)** :
  - **Barre de navigation sobre et homogène** (`Navbar` + `BrandLogo`) : fond translucide `saturate(180%) blur(16px)` avec bordure inférieure fine `1px`, liens plats sans capsule avec indicateur actif discret, logo compact sans micro-sous-texte à hauteur `<= 64px` et menu compte déroulant unifié (`Coordination` / espace du rôle, `Profil`, `Déconnexion`).
  - **Mode clair strict & ergonomie** : design système homogène sans basculement sombre automatique (`color-scheme: light`), page d'accueil soignée (*« La mobilisation en chiffres »* et *« Message du directeur »*), espace Coordination avec tiroir latéral de détails bénévole et espace Mentor clarifié.
  - **Page d'accueil administrable en base** : diaporama Hero multi-photos avec textes distincts par diapositive (`HeroSlide`) et barre de réseaux sociaux à droite (`Facebook`, `Instagram`, `TikTok`, `YouTube`), présentation *« C'est quoi JeMentore ? »* (`SiteSettings`), effectifs en grands chiffres (`KeyMetric`), message du directeur pleine largeur avec portrait, dernières actualités (`Article`), avis interactifs sans photo de fond avec navigation au clic (`Testimonial`), partenaires à défilement continu (`Partner`, partagés avec `/a-propos`) et bloc d'appel à participer.
  - **Gouvernance & Bureau de l'association** : gestion du statut de membre adhérent (`User.is_association_member`) et nomination des fonctions statutaires (*Président(e)*, *Secrétaire général(e)*, *Trésorier(ère)*… via `BoardMember`), affichées dynamiquement sur `/a-propos`.
  - **Profil, Photo & Coordonnées vérifiées (`/profil`)** : chaque utilisateur connecté peut modifier son profil, choisir ou téléverser sa photo (`User.avatar` / `avatar_url`, sinon avatar standard Femme/Homme/Neutre), et modifier son **adresse e-mail** ou son **numéro de téléphone** après validation par **code à 6 chiffres**.
  - **Version applicative** affichée automatiquement dans le pied de page et le Centre de Contrôle (`frontend/src/version.ts`).
- **Suivi pédagogique, Notifications & Protection** : dossiers élèves (`ELV-XXXXXX`), matching intelligent avec score d'adéquation, carnet de liaison, rappels automatiques de séances (jour J + post-séance avec checklist et notes admin), objectifs pédagogiques, pop-ups CMS (`AnnouncementPopup`), alertes internes OCI ONS et canal confidentiel de signalement (`/signalement-protection`).

---

## Gestion du Bureau & Profils utilisateurs

### 1. Éditer son profil, sa photo et ses coordonnées vérifiées (tout utilisateur)
1. Se connecter puis cliquer sur son avatar / **Profil** dans la barre de navigation (ou **Mon profil & ma photo** sur mobile → route `/profil`).
2. Cliquer sur **Choisir une photo** (JPG, PNG, WebP jusqu'à 5 Mo), renseigner une URL d'image externe, ou utiliser l'avatar standard (**Femme** / **Homme** / **Non précisé**).
3. Mettre à jour `Prénom`, `Nom`, `Île / Localisation`, `Ville / Village` et `Présentation / Biographie`, puis cliquer sur **Enregistrer mon profil**.
4. Pour changer d'**adresse e-mail** ou de **numéro de téléphone / WhatsApp**, utiliser le bloc **Coordonnées vérifiées** : saisir la nouvelle valeur, envoyer le code à 6 chiffres puis confirmer le code pour appliquer la modification.

### 2. Gérer le Bureau de l'association (Admin / Tech / Coordination)
1. **Identifier les membres adhérents** : dans le **Centre de Contrôle** (`/dashboard` ou `/admin-control`) → onglet **Utilisateurs & Rôles**, activer la pastille **Membre adhérent** sur les comptes concernés (le filtre *« Membres adhérents (Bureau) »* permet de les lister rapidement).
2. **Nommer un membre au Bureau** : aller dans **CMS & Contenu → Bureau → Ajouter** :
   - Sélectionner le compte utilisateur associé (son statut `Membre adhérent` s'active automatiquement à l'enregistrement), ou saisir un nom manuellement.
   - Choisir la **fonction statutaire** (*Président(e)*, *Vice-président(e)*, *Secrétaire général(e)*, *Secrétaire adjoint(e)*, *Trésorier(ère)*, *Trésorier(ère) adjoint(e)*, *Membre du bureau / Responsable de pôle*), éventuellement un **intitulé personnalisé**, un **pôle**, un **mandat** (ex. `2026–2028`) et une présentation.
   - **Photo** : laisser *Photo portrait* vide pour afficher automatiquement la photo définie par l'utilisateur dans `/profil`, ou saisir une URL spécifique pour la surcharger.
   - Régler l'**ordre d'affichage** et laisser **Affiché publiquement dans le Bureau** coché.
3. **Affichage public** : les membres actifs du Bureau apparaissent automatiquement dans la section *Bureau de l'association* de la page `/a-propos`.

---

## Architecture Technique

```text
Benevolat/
├── .github/workflows/main.yml     # CI/CD : tests Django + Vitest/build, puis déploiement SSH sur VPS
├── CHANGELOG.md                   # Historique des versions (SemVer)
├── DEPLOYMENT_GUIDE.md            # Stratégie Git, tags, environnements, VPS, cron & rollback
├── GUIDE_ARCHITECTURE_ET_AUDIT_SECURITE.md  # Audit de sécurité orienté preuves & reprise en main
├── docs/
│   ├── architecture.md            # Diagrammes UML Mermaid (Use Case, Classes, Séquence, Déploiement)
│   ├── cahier-des-charges.tex     # Cahier des charges v2.0 validé et aligné avec la livraison
│   ├── gestion-territoriale.md    # Architecture et déploiement territorial à 3 niveaux (Comores)
│   └── pv-recette.md              # Procès-Verbal de Recette (tests de livraison production)
├── docker-compose.yml             # Déploiement conteneurisé alternatif (backend + frontend)
├── maintenance.sh                 # Activation / désactivation maintenance en CLI sur VPS
├── start_dev.sh                   # Lancement local unifié (backend :8000 + frontend :5173)
├── backend/                       # Django 4.2 LTS + Django REST Framework + SimpleJWT
│   ├── config/                    # Settings, URLs, WSGI
│   └── apps/
│       ├── accounts/              # Utilisateurs, RBAC, origine/résidence, membres adhérents, avatars, OTP, changement e-mail/téléphone vérifié
│       ├── admin_dashboard/       # API monitoring serveur, systemd, logs, activité, audit
│       ├── cms/                   # SiteSettings, HeroSlide, BoardMember (Bureau), Partner (logos), EmailCampaign, pages, articles, métriques, FAQ, témoignages, SiteStatus
│       ├── core/                  # Middleware maintenance, pop-ups CMS (AnnouncementPopup), notifications (SMTP & OCI ONS), gestion d'erreurs ERR-XXXX, validateurs & throttling
│       ├── finance/               # Promesses de dons publiques et gestion interne (dons, dépenses, campagnes)
│       ├── matching/              # Binômes, portée territoriale et moteur de correspondance
│       ├── pedagogy/              # Matières, élèves, demandes, objectifs pédagogiques
│       ├── safeguarding/          # Alertes et signalements confidentiels cloisonnés
│       ├── sessions_track/        # Séances et comptes rendus
│       ├── territories/           # Îles, villes, bureaux insulaires/municipaux, OfficeUser, scoping strict 403 & rapports
│       └── volunteering/          # Profils bénévoles, origine vérifiée, missions publiques, candidatures
└── frontend/                      # React 18 + Vite + TypeScript + Tailwind CSS
    ├── public/                    # Logos adaptatifs (logo.png, logo-white.png), maintenance.html
    └── src/
        ├── api/                   # Client Axios JWT + détection HTTP 503 maintenance
        ├── components/            # Layout, Navbar (3 zones), BrandLogo, TerritorialBanner, OriginResidenceSelector, UI
        ├── context/               # AuthContext
        ├── pages/
        │   ├── admin/             # Centre de Contrôle Admin & Technique (inclut TerritoriesAdminTab)
        │   ├── auth/              # Connexion + OTP, profil (/profil), réinitialisation mot de passe
        │   ├── coordinator/       # Espace Coordination (mode clair strict, tiroir bénévole, portée territoriale)
        │   ├── dashboard/         # DashboardRouter (aiguillage par rôle & niveau territorial)
        │   ├── family/            # Espace Famille & Élève
        │   ├── public/            # Site vitrine CMS + page /maintenance plein écran
        │   ├── safeguarding/      # Espace Protection des mineurs
        │   ├── territories/       # Tableau de bord des bureaux insulaires et municipaux
        │   └── volunteer/         # Espace Mentor (mode clair strict)
        ├── types/                 # Interfaces TypeScript
        └── version.ts             # Version applicative synchronisée avec package.json
```

---

## Déploiement & mise à jour (VPS OCI `eu-paris-1`)

Chaque push sur `main` déclenche automatiquement les tests et le déploiement via [`.github/workflows/main.yml`](.github/workflows/main.yml). Pour une mise à jour ou vérification manuelle en SSH sur le VPS :

```bash
cd ~/solidarite-educative-comores
git pull origin main

# Backend (adapter ./venv/bin/... ou ./backend/venv/bin/... selon le serveur)
./venv/bin/pip install -r backend/requirements.txt
./venv/bin/python backend/manage.py migrate --noinput
./venv/bin/python backend/manage.py collectstatic --noinput
./venv/bin/python backend/manage.py check --deploy
sudo systemctl restart gunicorn

# Frontend
cd ~/solidarite-educative-comores/frontend
npm ci && npm run build
sudo systemctl reload nginx
```

---

## Tâches planifiées (`cron`) en production

Deux commandes Django assurent les envois automatiques en arrière-plan (idempotentes via base de données) :

- `send_scheduled_celebration_emails` : envoie les e-mails CMS activés (`AutomatedEmailRule`) pour les anniversaires et fêtes (Noël, Ramadan, Pâques, 6 juillet, etc.) — 1× / jour (`0 5 * * *` UTC = `08h00` heure Comores).
- `send_session_reminders` : envoie le rappel du jour J (*« vous avez cours aujourd'hui »*) et le rappel post-séance (*évaluation + carnet de liaison*) — toutes les 15 minutes (`*/15 * * * *`).

Tester sans rien envoyer avant d'activer sur le VPS :
```bash
./backend/venv/bin/python backend/manage.py send_scheduled_celebration_emails --dry-run
./backend/venv/bin/python backend/manage.py send_session_reminders --dry-run
```
Vérifier la `crontab` active sur le serveur (`crontab -l`). La configuration complète (avec verrou `flock -n` et journaux) est détaillée dans [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md#5-tâches-planifiées-cron--e-mails--rappels-automatiques).

---

## 6. Diagnostic rapide & Logs (Production)

| Symptôme / Besoin | Commande |
| :--- | :--- |
| État des services système | `systemctl is-active postgresql gunicorn nginx fail2ban` |
| Erreurs Backend (`500` / `502` / `ERR-...`) | `sudo journalctl -u gunicorn -n 50 --no-pager` |
| Configuration & logs d'erreur Nginx | `sudo nginx -t && sudo tail -n 50 /var/log/nginx/error.log` |
| Sécurité SSH (Fail2ban) | `sudo fail2ban-client status sshd` |
| Ports d'écoute locaux (`5432`, `8000`, `80`, `443`) | `sudo ss -tlnp` |
| Contrôle sécurité Django prod | `./venv/bin/python backend/manage.py check --deploy` |

---

## Versions, Releases, Architecture et Déploiement

- Consulte [`CHANGELOG.md`](CHANGELOG.md) pour le détail des versions (`MAJEUR.MINEUR.CORRECTIF`).
- Consulte [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) pour le flux Git (`main` + branches `feature/*`), la création des tags (`git tag -a vX.Y.Z`), le déploiement CI/CD et les tâches `cron`.
- Consulte [`docs/gestion-territoriale.md`](docs/gestion-territoriale.md) pour l'organisation territoriale à 3 niveaux, le cloisonnement API et la procédure de migration sans perte de données.
- Consulte [`docs/architecture.md`](docs/architecture.md) pour les diagrammes UML Mermaid complets (Cas d'utilisation, Classes, Séquence, Déploiement, Composants).
- Consulte [`docs/cahier-des-charges.tex`](docs/cahier-des-charges.tex) pour le cahier des charges LaTeX v2.0 validé et mis à jour.
- Consulte [`docs/pv-recette.md`](docs/pv-recette.md) pour le Procès-Verbal de Recette de mise en production.
- Consulte [`GUIDE_ARCHITECTURE_ET_AUDIT_SECURITE.md`](GUIDE_ARCHITECTURE_ET_AUDIT_SECURITE.md) pour l'audit de sécurité et le manuel de diagnostic.
