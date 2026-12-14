# Changelog — JeMentore (Solidarité Éducative Comores)

Toutes les modifications notables de ce projet sont documentées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et ce projet adopte le **versionnement sémantique** (`MAJEUR.MINEUR.CORRECTIF`) :
- **MAJEUR** (`X.0.0`) : changement incompatible avec les versions précédentes (API, modèle de données critique).
- **MINEUR** (`0.X.0`) : nouvelle fonctionnalité rétrocompatible.
- **CORRECTIF** (`0.0.X`) : correction de bug ou ajustement mineur sans rupture.

---

## [Non publié]

### Ajouté
- Documentation du workflow Git, des releases sémantiques, des environnements et du pipeline CI/CD dans `DEPLOYMENT_GUIDE.md` et `README.md`.

---

## [0.3.0] — 2026-12-14

### Ajouté
- **Centre de Contrôle Admin & Technique (A à Z)** (`/dashboard` pour `ADMIN`/`TECH` et `/admin-control`) :
  - API backend `apps.admin_dashboard` (`/api/admin-dashboard/stats|services|logs|activity|action|audit/`) avec journal d'audit persistant `AdminAuditLog`.
  - Supervision serveur (CPU, RAM, disque, latence BDD, uptime) et contrôle sécurisé des services `systemd` (`benevolat`, `gunicorn`, `nginx`, `postgresql`).
  - Explorateur de journaux (`journalctl`, logs Django, logs Nginx) et tableau d'audit administrateur.
  - Gestion complète des utilisateurs & rôles (`/api/auth/users/manage/`) et gestion CRUD complète du CMS (`/api/cms/*/manage/`).
  - Bascule du mode maintenance (`SiteStatus`) et réglage des durées de validité (confirmation e-mail, OTP).
- **Authentification renforcée & appareils de confiance** :
  - Confirmation d'adresse e-mail, vérification OTP à 6 chiffres lors d'une connexion depuis un nouvel appareil (`TrustedDevice`), rotation et révocation JWT (`logout-all`).

### Corrigé
- **Page `/maintenance` plein écran** : sortie de la route hors de `Layout` pour supprimer la barre de navigation et le pied de page, avec affichage dynamique du message et de la durée estimée depuis `/api/cms/status/`.
- **Pipeline CI/CD (`.github/workflows/main.yml`)** : ajout de l'installation des dépendances Python, des migrations Django, de `collectstatic`, du build frontend (`npm run build`) et du redémarrage `systemd`/`nginx` lors du déploiement sur le VPS.

---

## [0.2.0] — 2026-12-13

### Ajouté
- Identité complète des élèves côté coordination/familles et refonte responsive des tableaux de bord (`CoordinatorDashboard`, `VolunteerDashboard`, `FamilyDashboard`, `SafeguardingDashboard`).
- Page HTML statique de secours (`frontend/public/maintenance.html`) et script CLI `maintenance.sh`.

---

## [0.1.0] — 2026-10-21

### Ajouté
- Socle initial de la plateforme **JeMentore / Solidarité Éducative Comores** :
  - Backend Django REST + JWT (`accounts`, `cms`, `pedagogy`, `volunteering`, `matching`, `sessions_track`, `safeguarding`, `finance`).
  - Frontend React + Vite + TypeScript + Tailwind CSS.
  - Guide de déploiement initial et configuration Docker Compose.
