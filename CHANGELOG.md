# Changelog — JeMentore (Solidarité Éducative Comores)

Toutes les modifications notables de ce projet sont documentées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et ce projet adopte le **versionnement sémantique** (`MAJEUR.MINEUR.CORRECTIF`) :
- **MAJEUR** (`X.0.0`) : changement incompatible avec les versions précédentes (API, modèle de données critique).
- **MINEUR** (`0.X.0`) : nouvelle fonctionnalité rétrocompatible.
- **CORRECTIF** (`0.0.X`) : correction de bug ou ajustement mineur sans rupture.

---

## [Non publié]

### Ajouté
- **Gouvernance territoriale à 3 niveaux — National / Insulaire / Municipal** (`apps.territories`, migrations `territories.0001–0002`, `accounts.0012`, `pedagogy.0007–0008`, `volunteering.0008`, `matching.0004`, voir [`docs/gestion-territoriale.md`](docs/gestion-territoriale.md)) :
  - Entités `Island` (Ngazidja, Ndzuwani, Mwali), `City`, `Office` (bureaux insulaires et municipaux), `OfficeUser` (permissions granulaires par bureau) et `TerritorialReport` (rapports municipaux vers le bureau insulaire).
  - Rôles `ISLAND_MANAGER` (Bureau Insulaire), `CITY_MANAGER` (Bureau Municipal) et `STUDENT` (Espace Élève), distinction `origin_city` vérifiée vs `current_city` (résidence actuelle), et API `/api/territories/*` avec rattachement progressif des anciens dossiers sans ville d'origine.
  - Cloisonnement strict côté serveur (`apps/territories/scoping.py`) sur `pedagogy`, `volunteering`, `matching`, `sessions_track`, `safeguarding` et `accounts` avec rejet `HTTP 403` sur tout filtre hors ressort, protection anti-escalade (`role`, `origin_verified`, permissions `OfficeUser`) et traçabilité dans `AdminAuditLog`.
  - Écrans dédiés : `TerritorialBanner`, `OriginResidenceSelector`, `TerritoriesAdminTab`, `TerritorialManagerDashboard`, et filtrage/portée intercommunale ou interinsulaire traçable dans `CoordinatorDashboard`.
- **Refonte visuelle en mode clair strict & système de design épuré** (`index.css`, `tailwind.config.js`, `Navbar.tsx`, `BrandLogo.tsx`, `HomePage.tsx`, `CoordinatorDashboard.tsx`, `VolunteerDashboard.tsx`, `AdminControlDashboard.tsx`) :
  - Suppression du basculement automatique en mode sombre (`color-scheme: light` par défaut), harmonisation des tokens CSS (`--jm-bg`, `--jm-surface`, `--jm-border`, `--jm-accent`) et typographie système (`-apple-system`, `SF Pro Display` / `Text`, `Inter`).
  - **Barre de navigation en 3 zones** (`Navbar.tsx`, `BrandLogo.tsx`) : fond translucide homogène (`backdrop-filter: saturate(180%) blur(16px)`) avec bordure inférieure `1px`, liens centraux plats avec indicateur actif discret, logo adaptatif (`hideTagline` lorsque la hauteur est `<= 64px`), CTA « Faire un don » et menu compte déroulant unique (`Coordination` / espace du rôle, `Profil`, `Déconnexion`).
  - **Page d'accueil (`HomePage.tsx`)** : polissage de la section *« La mobilisation en chiffres »* (chiffres `tabular-nums`, bordures `rgba(0,0,0,0.08)`, rayon `20px`, cartes à hauteur homogène) et *« Message du directeur »* (liaison insécable évitant le chevron `»` orphelin, typographie système, liseré avatar `2px`).
  - **Espace Coordination (`CoordinatorDashboard.tsx`)** : thème clair strict, vivier bénévole compact ouvrant un tiroir latéral de détails ancré sous la navbar (`Attribuer un élève`, `Dossier`, `Contacter le bureau`, avertissement origine non rattachée) et polissage de l'onglet *« Élèves & Demandes »* (en-têtes `whitespace-nowrap`, 3 matières + badge `+N`, badge `À rattacher`).
  - **Espace Mentor (`VolunteerDashboard.tsx`)** : mode clair strict, en-tête simplifié, barre latérale sans troncature et hiérarchie clarifiée sur *Vue d'ensemble*, *Séances & Agenda* et *Élèves & Binômes*.
- **Tests frontend ajoutés** : `Navbar.test.tsx`, `CoordinatorDashboard.test.tsx`, `TerritoriesAdminTab.test.tsx` (23 fichiers / 47 tests Vitest).
- **Studio E-mails & Campagnes CMS** (`EmailCampaign`, migration `cms.0015`, `/api/cms/emails/*`, `EmailCampaignStudio.tsx`, `emailCampaignPresets.ts`) :
  - Composition d'e-mails multi-catégories (*Anniversaire*, *Événement & Rencontre*, *Infolettre*, *Remerciements*, *Appel à bénévoles*, *Partenaires*, *Bienvenue & Relance*, *Communication libre*) avec modèles prêts à l'emploi.
  - Personnalisation automatique (`{prenom}`, `{nom}`, `{nom_complet}`), intégration du logo JeMentore (`cid:`), aperçu visuel HTML dans l'administration, envoi d'un test ciblé et diffusion par audience (*Tous les actifs*, *Bénévoles*, *Familles*, *Membres adhérents*, *Équipe / Staff*, *Liste personnalisée*).
- **Vérification obligatoire pour modifier l'e-mail ou le numéro de téléphone** (`ContactChangeRequest`, migration `accounts.0008`, `/api/auth/contact-change/*`, `ProfilePage.tsx`) :
  - Blocage des modifications directes de `email` ou d'un `phone` existant sur `PATCH /api/auth/me/`.
  - Demande avec envoi d'un code à 6 chiffres (`POST /api/auth/contact-change/request/`) puis validation (`POST /api/auth/contact-change/confirm/`) avant prise en compte, et notification envoyée à l'adresse précédente.
- **Partenaires : téléversement de logos & bandeau défilant sans lien** (`Partner.logo`, migration `cms.0014`, `PartnersMarquee.tsx`) :
  - Upload direct du logo (`ImageField` en `FormData` ou URL) depuis l'onglet *Partenaires* du CMS.
  - Affichage public limité aux logos (sans texte ni lien cliquable caché) avec carrousel continu et pause au survol souris uniquement (`@media (hover: hover)`).
- **Parcours d'inscription mentor, avatars standards & navigation latérale des tableaux de bord** :
  - Inscription mentor simplifiée, confirmation e-mail puis configuration guidée (`/configurer-profil`, `MentorProfileSetupPage`) avant candidature directe aux missions.
  - Avatars SVG par défaut selon le genre (`FEMALE`, `MALE`, `UNSPECIFIED`) avec détection automatique du prénom (`avatars.py` / `avatar.ts`).
  - Menu latéral responsive pour les tableaux de bord (`DashboardSidebarLayout`), pages d'erreur dédiées (`ErrorPage` 403/404/500 + `AppErrorBoundary`), export PDF, gestion du scroll (`ScrollManager`) et logo rotatif lié au défilement (`ScrollLogoSpinner`).
- **Page d'accueil & Barre de navigation transparente** (`HomePage.tsx`, `Navbar.tsx`, `Layout.tsx`, `index.css`) :
  - Bannière Hero pleine largeur en diaporama multi-photos (`HeroSlide`, migration `cms.0011`, `/api/cms/slides/` et onglet **Diaporama** dans `CmsTab.tsx`) avec texte distinct par photo, défilement manuel/automatique et voile dégradé adaptable.
  - Barre de navigation transparente sur toutes les pages (`fixed top-0`, variante sombre ou claire selon l'en-tête, verre givré au défilement) et suppression du bouton *Trouver un mentor* de la barre supérieure.
  - Nouvel enchaînement : *« C'est quoi JeMentore ? »* + bouton *En savoir plus*, *Effectifs* avec images illustratives, *Message du directeur* pleine largeur avec photo portrait/nom/fonction, *Dernières actualités*, *Avis & Témoignages* sans photo de fond avec navigation par clic (*Avis suivant*), *Nos partenaires* avec défilement horizontal continu (`.jm-marquee-track`), et bloc d'appel à participer.
- **CMS complet en base de données (`SiteSettings` + `KeyMetric.image_url`)** :
  - Modèle singleton `SiteSettings` (`GET /api/cms/settings/`, `GET/PUT/PATCH /api/cms/settings/manage/`), migration `cms.0009` et champ `image_url` sur `KeyMetric`.
  - Nouvel onglet **Contenu du site** et champs visuels enrichis dans `CmsTab.tsx` pour éditer en base tous les textes, photos et liens globaux (`HomePage`, `AboutPage`, `ProgramsPage`, `SocialLinks`).
- **Membres adhérents & Bureau de l'association (`User.is_association_member` + `BoardMember`)** :
  - Champ `is_association_member` sur `User` (migration `accounts.0005`), filtrable et activable dans `UsersTab.tsx`.
  - Modèle `BoardMember` (migration `cms.0010`) reliant un compte inscrit à une fonction statutaire (*Président(e)*, *Secrétaire général(e)*, *Trésorier(ère)*…), endpoints `/api/cms/board/` & `/api/cms/board/manage/`, onglet **Bureau** dans `CmsTab.tsx`, et affichage public sur `/a-propos` (`AboutPage.tsx`, avec `PartnersMarquee` partagé et reprise automatique de la photo de profil utilisateur `effective_photo_url`).
- **Profil & Photo utilisateur (`/profil`)** :
  - Champs `User.avatar` (upload multipart `ImageField`, max 5 Mo) et `User.avatar_url` (migration `accounts.0006`) exposés via `/api/auth/me/` (`avatar_display`, `remove_avatar`).
  - Page dédiée `ProfilePage.tsx` (`/profil`) accessible depuis `Navbar.tsx` (desktop et mobile) pour chaque utilisateur connecté, tous rôles confondus, ainsi que le proxy Vite `/media` en développement.
- **Tests CMS backend** (`apps/cms/tests.py`) : couverture de `SiteSettings`, `KeyMetric.image_url` et `BoardMember`.
- **Page `/maintenance` animée & rechargement automatique** : 3 engrenages imbriqués en rotation continue (`.jm-gear-cw` / `.jm-gear-ccw`), compte à rebours de vérification automatique toutes les 10 secondes sur `/maintenance` et `maintenance.html`, et bascule automatique des pages publiques actives dans `Layout.tsx`.
- **Logos transparents et adaptatifs** : suppression du fond blanc sur `logo.png`, nouvelle variante sombre sur fond transparent `logo-white.png`, et composant React `BrandLogo` (avec gestion des e-mails via `EMAIL_LOGO_URL` et métadonnées JSON-LD `JeMentore`).

### Corrigé
- **Stabilité des onglets CMS (`CmsTab.tsx`)** : réinitialisation immédiate de la liste lors du changement d'onglet (`selectSection` + `loadedSection`) et garde-fous sur les chaînes nulles dans `renderItemSummary` (corrige le crash `undefined is not an object (evaluating 'f.answer.slice')` sur *Témoignages*, *FAQ* et *Jalons*).
- **Persistance de la validation des bénévoles** : création de `VolunteerProfileManageSerializer` et restriction de `VolunteerProfileDetailView` à `IsAdminOrCoordinator` avec synchronisation automatique de `User.is_verified` (corrige le retour en `PENDING` après rechargement côté coordinateur) et tests associés dans `apps/volunteering/tests.py`.
- **CI/CD & Observabilité VPS** : vérification `npm run build` dans le job `test-frontend`, redémarrage strict `benevolat`/`gunicorn` et rechargement `nginx` dans `.github/workflows/main.yml`, ajout de `psycopg2-binary` dans `backend/requirements.txt`, journalisation `admin_dashboard.audit` vers `stdout` (`journalctl`), et service `journalctl` initialisé sur `gunicorn` par défaut dans `LogsAuditTab`.
- **Cohérence de marque e-mail** : uniformisation de `EMAIL_FROM_NOREPLY` et `EMAIL_FROM_CONTACT` sur `JeMentore`.

---

## [0.3.1] — 2026-12-14

### Corrigé
- **Nom d'expéditeur des e-mails** : correction de `DEFAULT_FROM_EMAIL` dans `backend/config/settings.py` (`JeMentore <contact@jementore.fr>` au lieu de `Je Mentor`).

---

## [0.3.0] — 2026-12-14

### Ajouté
- **Centre de Contrôle Admin & Technique (A à Z)** (`/dashboard` pour `ADMIN`/`TECH` et `/admin-control`) :
  - API backend `apps.admin_dashboard` (`/api/admin-dashboard/stats|services|logs|activity|action|audit/`) avec journal d'audit persistant `AdminAuditLog`.
  - Supervision serveur (CPU, RAM, disque, latence BDD, uptime) et contrôle sécurisé des services `systemd` (`benevolat`, `gunicorn`, `nginx`, `postgresql`).
  - Explorateur de journaux (`journalctl`, logs Django, logs Nginx) et tableau d'audit administrateur.
  - Gestion complète des utilisateurs & rôles (`/api/auth/users/manage/`) et gestion CRUD complète du CMS (`/api/cms/*/manage/`).
  - Bascule du mode maintenance (`SiteStatus`) et réglage des durées de validité (confirmation e-mail, OTP).
  - **Notifications e-mail optionnelles de maintenance** (`SiteStatusView` + `send_maintenance_status_notification`) : envoi en copie cachée (BCC par lots de 50) aux utilisateurs actifs lors de la mise en maintenance ou de la remise en ligne, piloté depuis l'onglet *Serveur & Services*.
  - **Affichage de la version applicative** (`frontend/src/version.ts` synchronisé avec `frontend/package.json`) dans le pied de page et l'en-tête du Centre de Contrôle.
- **Authentification renforcée & appareils de confiance** :
  - Confirmation d'adresse e-mail, vérification OTP à 6 chiffres lors d'une connexion depuis un nouvel appareil (`TrustedDevice`), rotation et révocation JWT (`logout-all`).
- **Documentation** : création de `CHANGELOG.md` et refonte de `DEPLOYMENT_GUIDE.md` et `README.md` (workflow Git, releases SemVer, environnements et CI/CD).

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
