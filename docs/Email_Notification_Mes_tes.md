# Tests des e-mails JeMentore

## A. En local (sur le Mac, aucun e-mail réel)

### 1. Préparer le projet

Remplacer le chemin par celui du projet sur le Mac.

```bash
cd ~/chemin/vers/solidarite-educative-comores
python3 -m venv venv
./venv/bin/pip install -r backend/requirements.txt
```

### 2. Forcer l'affichage des e-mails dans le terminal

À refaire dans chaque nouveau terminal. Ces variables passent avant `backend/.env`.

```bash
export EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
export OCI_NOTIFICATIONS_ENABLED=False
export DEBUG=True
grep '^DB_' backend/.env 2>/dev/null | cut -d= -f1,2 | grep -v PASSWORD
```

La dernière commande doit ne rien afficher ou désigner une base **locale**. Ne jamais faire ces tests sur la base de production.

```bash
./venv/bin/python backend/manage.py migrate
./venv/bin/python backend/manage.py check
```

### 3. E-mail de base

```bash
./venv/bin/python backend/manage.py sendtestemail test@example.com
```

### 4. Anniversaires et fêtes

Activer d'abord les règles voulues dans l'interface locale (`./start_dev.sh`).

```bash
# Simulation
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2027-01-01 --dry-run
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2026-12-25 --dry-run
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2027-07-06 --dry-run
 
# Affiche le contenu des e-mails dans le terminal (base locale uniquement)
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2027-01-01
 
# Relancer : vérifie qu'il n'y a pas de doublon (0 nouvel envoi attendu)
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2027-01-01
```

Il faut au moins un utilisateur actif avec une adresse e-mail. Pour l'anniversaire, sa date de naissance doit correspondre à la date testée. Pour l'Aïd, le Ramadan et Pâques, renseigner la date de la règle.

### 5. Rappels de séances

Créer d'abord dans l'interface locale une séance prévue aujourd'hui.

```bash
./venv/bin/python backend/manage.py send_session_reminders --dry-run
./venv/bin/python backend/manage.py send_session_reminders
```

### 6. Tests automatiques du projet

```bash
cd backend && ../venv/bin/python manage.py test ; cd ..
```

S'il affiche `Ran 0 tests`, le projet n'a pas de tests détectés.

## B. En ligne (serveur)

**Règle de sécurité :** ne jamais lancer `send_scheduled_celebration_emails` ou `send_session_reminders` sans `--dry-run` pour un essai. Les vrais utilisateurs recevraient les messages.

### 1. Connexion et configuration

```bash
ssh benevola
cd ~/solidarite-educative-comores
./venv/bin/python backend/manage.py check
grep '^EMAIL_BACKEND' backend/.env
```

### 2. Envoi réel à soi-même

```bash
./venv/bin/python backend/manage.py sendtestemail ton@adresse.com
```

Vérifier la réception, y compris dans les spams.

### 3. Simulations

```bash
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --dry-run
./venv/bin/python backend/manage.py send_scheduled_celebration_emails --date 2027-01-01 --dry-run
./venv/bin/python backend/manage.py send_session_reminders --dry-run
```

### 4. Cron et journaux

```bash
crontab -l | grep -E "send_scheduled|send_session"
grep CRON /var/log/syslog | grep jementore | tail
tail -n 30 ~/logs/cron_emails.log
tail -n 30 ~/logs/cron_reminders.log
```

Un journal n'existe qu'après la première exécution de sa tâche.
 