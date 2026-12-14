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
git checkout v0.2.0
./venv/bin/pip install -r backend/requirements.txt
./venv/bin/python backend/manage.py migrate --noinput
./venv/bin/python backend/manage.py collectstatic --noinput
cd frontend && npm ci && npm run build
sudo systemctl restart benevolat && sudo systemctl reload nginx
```

---

## 3. Environnements et secrets

Le cycle de vie s'appuie sur trois environnements :
1. **Local** : poste de développement (`DEBUG=True`, SQLite par défaut, `vite` sur `:5173`, `runserver` sur `:8000`).
2. **Staging** *(recommandé avant grosse release)* : copie isolée du site pour valider les migrations et le build sur des données proches de la prod.
3. **Production** : serveur VPS Linux (`DEBUG=False`, PostgreSQL, Gunicorn via `systemd`, Nginx en reverse proxy HTTPS).

**Secrets** : les mots de passe, `SECRET_KEY`, identifiants SMTP et paramètres de base de données résident exclusivement dans `backend/.env` (et dans les *GitHub Secrets* `SSH_HOST`, `SSH_USER`, `SSH_KEY` pour la CI/CD). Ces fichiers ne sont **jamais** commités dans Git.

---

## 4. Déploiement en production (CI/CD GitHub Actions → VPS systemd + Nginx)

Le workflow [`.github/workflows/main.yml`](.github/workflows/main.yml) automatise chaque push sur `main` :

1. **Tests automatisés (`test-backend` & `test-frontend`)** :
   - Exécution des tests Django (`python manage.py test`) sous Python 3.12.
   - Exécution des tests Vitest (`npm test`) sous Node.js 20.
   - Si un test échoue, le déploiement est bloqué.
2. **Déploiement SSH (`deploy`, conditionné par `needs: [test-backend, test-frontend]`)** :
   - Connexion SSH au VPS et synchronisation stricte avec `origin/main` (`git fetch` + `git reset --hard origin/main`, sans écraser `.env`, `db.sqlite3` ni `media/`).
   - Mise à jour Python (`pip install -r backend/requirements.txt`), migrations (`manage.py migrate --noinput`) et fichiers statiques (`collectstatic --noinput`).
   - Compilation du frontend (`cd frontend && npm ci && npm run build` → génère `frontend/dist/`).
   - Redémarrage du service applicatif `systemd` (`benevolat` / `gunicorn`) et rechargement de `nginx`.

### Prérequis initiaux sur le VPS (Ubuntu 22.04 / 24.04)
- **Systemd** : service `/etc/systemd/system/benevolat.service` lançant Gunicorn (`config.wsgi:application`).
- **Permissions sudoers** *(pour redémarrer les services depuis le Centre de Contrôle ou la CI sans mot de passe)* :
  ```text
  ubuntu ALL=(ALL) NOPASSWD: /bin/systemctl restart benevolat, /bin/systemctl reload benevolat, /bin/systemctl reload nginx, /bin/systemctl restart nginx
  ```
- **Nginx** : sert `frontend/dist/` en statique (fallback `try_files $uri $uri/ /index.html;`) et proxifie `/api/` et `/admin/` vers Gunicorn (`127.0.0.1:8000`).
- **HTTPS** : certificat Let's Encrypt via `sudo apt install -y certbot python3-certbot-nginx`.

### Mode maintenance rapide
- Depuis le **Centre de Contrôle** (`/dashboard` → *Serveur & Services* → *Mode Maintenance & Sécurité*), ou
- En SSH via le script [`maintenance.sh`](maintenance.sh) :
  ```bash
  ./maintenance.sh on     # Active le mode maintenance (HTTP 503 public)
  ./maintenance.sh off    # Remet le site en ligne
  ./maintenance.sh status # Vérifie l'état actuel
  ```

---

## 5. Cas particulier : versionnement de l'API

Les routes actuelles utilisent le préfixe `/api/...` (`accounts`, `cms`, `pedagogy`, `volunteering`, `matching`, `sessions`, `safeguarding`, `finance`, `admin-dashboard`). Tant que seul le frontend JeMentore consomme cette API, ce format unique suffit. Si des clients externes (application mobile ou partenaires tiers) venaient à l'utiliser, il faudra introduire un préfixe explicite `/api/v1/...` avant toute évolution incompatible (`/api/v2/...`).

---

## Annexe : Déploiement alternatif via Docker Compose

Un fichier [`docker-compose.yml`](docker-compose.yml) est également présent pour exécuter localement ou sur un serveur conteneurisé les services `backend` et `frontend` :
```bash
docker compose up -d --build
```
*(En environnement Docker, il est recommandé de taguer chaque image par version, ex. `jementore-backend:0.3.0`, pour pouvoir relancer immédiatement l'image précédente en cas d'incident).*
