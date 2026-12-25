# Guide de Déploiement, Versions & Releases — JeMentore

Ce guide décrit le cycle complet de développement, de gestion des versions et de mise en production de **JeMentore (Solidarité Éducative Comores)**.

---

## 1. Le code : Git et stratégie de branches

- **`main`** contient toujours le code stable prêt pour la production.
- Chaque évolution ou correction se développe dans une branche dédiée :
  - `feature/<nom>` pour une nouvelle fonctionnalité (ex. `feature/dashboard-admin`)
  - `fix/<nom>` ou `hotfix/<nom>` pour un correctif (ex. `hotfix/page-connexion`)
- Après tests et relecture, la branche est fusionnée dans `main` (via Pull Request).
- **Règle d'or** : on ne modifie jamais le code directement sur le serveur VPS. On pousse sur Git, puis on déploie depuis Git.

---

## 2. Les releases : versionnement sémantique et tags Git

Le projet suit le versionnement sémantique `MAJEUR.MINEUR.CORRECTIF` (ex. `0.3.0`, `1.4.2`) :
- **CORRECTIF** (`0.3.0` → `0.3.1`) : correction de bug rétrocompatible
- **MINEUR** (`0.3.0` → `0.4.0`) : nouvelle fonctionnalité rétrocompatible
- **MAJEUR** (`0.x.y` → `1.0.0` ou `1.x` → `2.0`) : changement majeur ou rupture de compatibilité

### Publier une nouvelle version
1. Mettre à jour [`CHANGELOG.md`](CHANGELOG.md) (déplacer les éléments de `[Non publié]` vers la nouvelle section `[X.Y.Z] — AAAA-MM-JJ`) et `version` dans `frontend/package.json` (affiché automatiquement dans le pied de page et le Centre de Contrôle).
2. Commiter et fusionner dans `main`.
3. Poser un tag Git annoté sur `main` :
   ```bash
   git tag -a v0.3.0 -m "Ajout du Centre de Contrôle Admin & Technique"
   git push origin v0.3.0
   ```

### Revenir rapidement à une version précédente (rollback)
En cas de régression en production sur le VPS :
```bash
cd /home/ubuntu/solidarite-educative-comores
git fetch --tags
git checkout v0.3.1
./venv/bin/pip install -r backend/requirements.txt   # ou ./backend/venv/bin/pip
./venv/bin/python backend/manage.py migrate --noinput
./venv/bin/python backend/manage.py collectstatic --noinput
cd frontend && npm ci && npm run build
sudo systemctl restart gunicorn && sudo systemctl reload nginx
```

---

## 3. Environnements et secrets

Le cycle de vie s'appuie sur trois environnements :
1. **Local** : poste de développement (`DEBUG=True`, SQLite par défaut, `vite` sur `:5173`, `runserver` sur `:8000`).
2. **Staging** *(recommandé avant grosse release)* : copie isolée du site pour valider les migrations et le build sur des données proches de la prod.
3. **Production** : serveur VPS Linux (`DEBUG=False`, PostgreSQL, Gunicorn via `systemd`, Nginx en reverse proxy HTTPS).

**Secrets** : les mots de passe, `SECRET_KEY`, identifiants SMTP et paramètres de base de données résident exclusivement dans `backend/.env` (et dans les *GitHub Secrets* `SSH_HOST`, `SSH_USER`, `SSH_KEY` pour la CI/CD). Ces fichiers ne sont **jamais** commités dans Git.

Variables principales attendues dans `backend/.env` en production :
- **Django & PostgreSQL** : `SECRET_KEY`, `DEBUG=False`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` *(si `DB_PASSWORD` est vide, SQLite `backend/db.sqlite3` est utilisé par défaut)*.
- **E-mails SMTP & branding** : `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`, `EMAIL_LOGO_URL`, `EMAIL_TO_CONTACT`, `EMAIL_TO_COORDINATION`, `EMAIL_TO_ADMIN`, `EMAIL_TO_TECH`, `SAFEGUARDING_OFFICER_EMAIL`.
- **JWT** : `JWT_ACCESS_MINUTES` (défaut `15`), `JWT_REFRESH_HOURS` (défaut `24`), `JWT_REMEMBER_ME_DAYS` (défaut `7`).
- **Centre de Contrôle (optionnel)** : `DASHBOARD_SYSTEMD_SERVICES`, `DASHBOARD_LOG_FILE`, `DASHBOARD_NGINX_ERROR_LOG`, `DASHBOARD_NGINX_ACCESS_LOG`.

---

## 4. Déploiement en production (CI/CD GitHub Actions → VPS systemd + Nginx)

Le workflow [`.github/workflows/main.yml`](.github/workflows/main.yml) automatise chaque push sur `main` :

1. **Tests automatisés (`test-backend` & `test-frontend`)** :
   - Exécution des tests Django (`python manage.py test`) sous Python 3.12.
   - Exécution des tests Vitest et vérification du build (`npm test && npm run build`) sous Node.js 20.
   - Si un test ou le build échoue, le déploiement est bloqué.
2. **Déploiement SSH (`deploy`, conditionné par `needs: [test-backend, test-frontend]`)** :
   - Connexion SSH au VPS et synchronisation stricte avec `origin/main` (`git fetch` + `git reset --hard origin/main`, sans écraser `.env`, `db.sqlite3` ni `media/`).
   - Mise à jour Python (`pip install -r backend/requirements.txt`), migrations (`manage.py migrate --noinput`) et fichiers statiques (`collectstatic --noinput`).
   - Compilation du frontend (`cd frontend && npm ci || npm install && npm run build` → génère `frontend/dist/`).
   - Redémarrage strict du service applicatif `systemd` (`gunicorn` / `benevolat`) et rechargement de `nginx`.

### Prérequis initiaux sur le VPS (Ubuntu 22.04 / 24.04)
- **Systemd** : service `/etc/systemd/system/gunicorn.service` lançant Gunicorn (`config.wsgi:application` sur `127.0.0.1:8000`).
- **Permissions sudoers** *(pour redémarrer les services depuis le Centre de Contrôle ou la CI sans mot de passe — vérifie le chemin avec `which systemctl`)* :
  ```text
  ubuntu ALL=(ALL) NOPASSWD: /usr/bin/systemctl restart gunicorn, /usr/bin/systemctl reload gunicorn, /usr/bin/systemctl reload nginx, /usr/bin/systemctl restart nginx
  ```
- **Accès aux journaux (Centre de Contrôle)** : ajouter `ubuntu` aux groupes `adm` et `systemd-journal` puis redémarrer Gunicorn :
  ```bash
  sudo usermod -aG adm,systemd-journal ubuntu
  sudo systemctl restart gunicorn
  ```
- **Nginx** : sert `frontend/dist/` en statique (fallback `try_files $uri $uri/ /index.html;`), sert `/media/` (`alias /home/ubuntu/solidarite-educative-comores/backend/media/;`) pour les fichiers téléversés (`avatars/`, `partners/`, `testimonials/`) et proxifie `/api/` et `/admin/` vers Gunicorn (`127.0.0.1:8000`).
- **HTTPS** : certificat Let's Encrypt via `sudo apt install -y certbot python3-certbot-nginx`.

### Redémarrer le serveur (`gunicorn` + `nginx`)
- **En SSH sur le VPS** :
  ```bash
  sudo systemctl restart gunicorn
  sudo systemctl reload nginx
  sudo systemctl status gunicorn nginx --no-pager
  ```
- **Depuis le Centre de Contrôle** : `/dashboard` → *Serveur & Services* → bouton **Redémarrer** (`gunicorn`) ou **Reload** (`nginx`).
- **Automatiquement** : exécuté à la fin de chaque déploiement GitHub Actions sur `main`.

### Mode maintenance rapide
- Depuis le **Centre de Contrôle** (`/dashboard` → *Serveur & Services* → *Mode Maintenance & Sécurité*), avec option d'envoi d'e-mail en copie cachée (BCC) aux utilisateurs actifs à l'activation ou à la fin de maintenance, ou
- En SSH via le script [`maintenance.sh`](maintenance.sh) :
  ```bash
  ./maintenance.sh on     # Active le mode maintenance (HTTP 503 public)
  ./maintenance.sh off    # Remet le site en ligne
  ./maintenance.sh status # Vérifie l'état actuel
  ```

---

## 5. Tâches planifiées (`cron`) — E-mails & Rappels automatiques

Le projet inclut **deux commandes Django** qui doivent tourner automatiquement en arrière-plan sur le VPS via `cron` (Django ne contient pas de scheduler intégré) :

| Commande | Rôle | Fréquence conseillée | Sécurité anti-doublon (idempotence) |
| :--- | :--- | :--- | :--- |
| `send_scheduled_celebration_emails` | Envoie les e-mails CMS activés (`is_enabled=True`) pour les anniversaires et fêtes (Noël, Ramadan, Pâques, Aïd…). | **1× / jour** (ex. 08h00 heure Comores) | Table `AutomatedEmailDispatchLog` (`rule`, `recipient_email`, `occurrence_key`). |
| `send_session_reminders` | Envoie le rappel « vous avez cours aujourd'hui » (jour J) puis le rappel « évaluation + carnet de liaison » une fois le cours terminé sans bilan. | **Toutes les 15 min** (`*/15 * * * *`) | Champs `day_reminder_sent_at` et `post_session_reminder_sent_at` sur `TutoringSession`. |

### Étape 1 — Tester en simulation (`--dry-run`) en SSH
Avant d'activer le `cron`, vérifiez le chemin exact du `venv` sur le VPS puis lancez les commandes en mode simulation (aucun e-mail envoyé) :
```bash
cd /home/ubuntu/solidarite-educative-comores
ls -d venv/bin/python backend/venv/bin/python 2>/dev/null

# Remplacer ./venv/bin/python par ./backend/venv/bin/python si besoin
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --dry-run
./venv/bin/python backend/manage.py send_session_reminders --dry-run
```

### Étape 2 — Configurer la `crontab` sur le VPS
Créer le dossier de logs puis ouvrir la `crontab` de l'utilisateur applicatif (`ubuntu`) :
```bash
mkdir -p /home/ubuntu/logs
crontab -e
```

Ajouter les lignes suivantes (adapter `venv/bin/python` si votre environnement est dans `backend/venv/bin/python`) :
```cron
# Fuseau : si le VPS est en UTC (voir `timedatectl`), 05h00 UTC = 08h00 heure Comores (Indian/Comoro, UTC+3)
0 5 * * * /usr/bin/flock -n /tmp/jementore_celebrations.lock /home/ubuntu/solidarite-educative-comores/venv/bin/python /home/ubuntu/solidarite-educative-comores/backend/manage.py send_scheduled_celebration_emails >> /home/ubuntu/logs/cron_emails.log 2>&1

# Rappels séances (jour J + post-séance évaluation/carnet) toutes les 15 minutes
*/15 * * * * /usr/bin/flock -n /tmp/jementore_reminders.lock /home/ubuntu/solidarite-educative-comores/venv/bin/python /home/ubuntu/solidarite-educative-comores/backend/manage.py send_session_reminders >> /home/ubuntu/logs/cron_reminders.log 2>&1
```

> **Pourquoi `flock -n` ?** Si le serveur SMTP met du temps à répondre, `flock` empêche une deuxième exécution de démarrer en parallèle et garantit qu'un e-mail ne sera jamais envoyé en double.  
> **Note fuseau horaire :** Django utilise `TIME_ZONE = 'Indian/Comoro'` (UTC+3), donc les dates d'anniversaire/séance sont toujours comparées en heure comorienne, même si l'horloge système Linux du VPS OCI est en UTC.

### Étape 3 — Vérifier le bon fonctionnement (reprise / maintenance)
```bash
crontab -l                                      # Vérifier que les 2 lignes sont enregistrées
tail -n 50 /home/ubuntu/logs/cron_emails.log    # Voir le compte-rendu des anniversaires / fêtes
tail -n 50 /home/ubuntu/logs/cron_reminders.log # Voir le compte-rendu des rappels de séances
```

---

## 6. Cas particulier : versionnement de l'API

Les routes actuelles utilisent le préfixe `/api/...` (`accounts`, `cms`, `pedagogy`, `volunteering`, `matching`, `sessions`, `safeguarding`, `finance`, `admin-dashboard`). Tant que seul le frontend JeMentore consomme cette API, ce format unique suffit. Si des clients externes (application mobile ou partenaires tiers) venaient à l'utiliser, il faudra introduire un préfixe explicite `/api/v1/...` avant toute évolution incompatible (`/api/v2/...`).

---

## Annexe : Déploiement alternatif via Docker Compose

Un fichier [`docker-compose.yml`](docker-compose.yml) est également présent pour exécuter localement ou sur un serveur conteneurisé les services `backend` et `frontend` :
```bash
docker compose up -d --build
```
*(En environnement Docker, il est recommandé de taguer chaque image par version, ex. `jementore-backend:0.3.0`, pour pouvoir relancer immédiatement l'image précédente en cas d'incident).*
