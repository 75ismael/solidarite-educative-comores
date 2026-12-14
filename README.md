# JeMentore — Solidarité Éducative Comores

Plateforme associative solidaire d'accompagnement scolaire pour les élèves des Comores (coordination France / Comores), composée d'un **Backend REST Django + Centre de Contrôle système** et d'un **Frontend React optimisé pour connexions faibles**.

---

## Démarrage Rapide (Environnement local)

### 1. Lancer le Backend Django (API & Admin)

```bash
cd backend
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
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
# Backend
cd backend && venv/bin/python manage.py test apps.admin_dashboard

# Frontend (tests Vitest + vérification TypeScript + build Vite)
cd frontend && npm test && npm run build
```

---

## Rôles et Portails

| Rôle | Code | Portail / Accès |
| :--- | :--- | :--- |
| **Administrateur** | `ADMIN` | Centre de Contrôle A à Z (`/dashboard`, `/admin-control`) + accès `/coordination` & `/admin/` |
| **Équipe Technique** | `TECH` | Centre de Contrôle A à Z (`/dashboard`, `/admin-control`) : serveur, services `systemd`, logs, maintenance |
| **Coordinateur** | `COORDINATOR` | Espace Coordination (`/dashboard`, `/coordination`) : demandes, matching, binômes, alertes |
| **Bénévole** | `VOLUNTEER` | Portail Bénévole : binômes, calendrier des séances, comptes rendus |
| **Parent / Enseignant** | `PARENT` / `TEACHER` | Espace Famille : suivi des élèves, séances et objectifs pédagogiques |
| **Protection Mineurs** | `SAFEGUARDING_OFFICER` | Espace Protection (`/dashboard`) : traitement confidentiel des signalements (`SIG-XXXXXX`) |
| **Responsable Financier** | `FINANCIAL_OFFICER` | Portail Transparence (`/transparence`) : dons, dépenses et justificatifs |

---

## Fonctionnalités Clés

- **Sécurité & Authentification JWT** : confirmation d'e-mail, vérification par code OTP à 6 chiffres sur nouvel appareil (`TrustedDevice`), rotation et révocation globale des jetons (`logout-all`).
- **Centre de Contrôle Admin & Technique (`A à Z`)** :
  - Supervision serveur (CPU, RAM, disque, latence BDD, uptime) et redémarrage/rechargement sécurisé des services `systemd` (`benevolat`, `gunicorn`, `nginx`, `postgresql`).
  - Explorateur de journaux (`journalctl`, Django, Nginx) et journal d'audit persistant (`AdminAuditLog`).
  - Gestion complète des comptes/rôles et CRUD complet du CMS (articles, pages, indicateurs, témoignages, FAQ, jalons, partenaires, messages de contact).
  - Mode maintenance activable en un clic (`SiteStatus`) avec page `/maintenance` plein écran (sans barre de navigation ni pied de page).
- **Suivi pédagogique & Protection** : dossiers élèves (`ELV-XXXXXX`), matching intelligent avec score d'adéquation, carnet de liaison, objectifs pédagogiques et canal confidentiel de signalement (`/signalement-protection`).

---

## Architecture Technique

```text
Benevolat/
├── .github/workflows/main.yml     # CI/CD : tests Django + Vitest, puis déploiement SSH sur VPS
├── CHANGELOG.md                   # Historique des versions (SemVer)
├── DEPLOYMENT_GUIDE.md            # Stratégie Git, tags, environnements, VPS & rollback
├── maintenance.sh                 # Activation / désactivation maintenance en CLI sur VPS
├── backend/                       # Django 4.2 LTS + Django REST Framework + SimpleJWT
│   ├── config/                    # Settings, URLs, WSGI
│   └── apps/
│       ├── accounts/              # Utilisateurs, RBAC, OTP, appareils de confiance
│       ├── admin_dashboard/       # API monitoring serveur, systemd, logs, activité, audit
│       ├── cms/                   # Pages, articles, métriques, FAQ, témoignages, SiteStatus
│       ├── core/                  # Middleware maintenance, e-mails, gestion d'erreurs
│       ├── finance/               # Dons, dépenses, campagnes et transparence publique
│       ├── matching/              # Binômes et moteur de correspondance
│       ├── pedagogy/              # Matières, élèves, demandes, objectifs pédagogiques
│       ├── safeguarding/          # Alertes et signalements confidentiels
│       ├── sessions_track/        # Séances et comptes rendus
│       └── volunteering/          # Profils bénévoles, missions publiques, candidatures
└── frontend/                      # React 18 + Vite + TypeScript + Tailwind CSS
    └── src/
        ├── api/                   # Client Axios JWT + détection HTTP 503 maintenance
        ├── context/               # AuthContext
        ├── pages/
        │   ├── admin/             # Centre de Contrôle Admin & Technique (A à Z)
        │   ├── auth/              # Connexion + OTP, réinitialisation mot de passe
        │   ├── coordinator/       # Espace Coordination
        │   ├── family/            # Espace Famille
        │   ├── public/            # Site vitrine CMS + page /maintenance plein écran
        │   ├── safeguarding/      # Espace Protection des mineurs
        │   └── volunteer/         # Espace Bénévole
        └── types/                 # Interfaces TypeScript
```

---

## Versions, Releases et Déploiement

- Consulte [`CHANGELOG.md`](CHANGELOG.md) pour le détail des versions (`MAJEUR.MINEUR.CORRECTIF`).
- Consulte [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) pour le flux Git (`main` + branches `feature/*`), la création des tags (`git tag -a vX.Y.Z`), la gestion des environnements (`local`, `staging`, `production`) et le déploiement CI/CD sur le VPS.
