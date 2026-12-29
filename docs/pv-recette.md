# Procès-Verbal de Recette (PV de Recette) — JeMentore

* **Projet** : JeMentore (`solidarite-educative-comores`)
* **Environnement testé** : Production (`https://jementore.fr`)
* **Date** : ____ / ____ / 2026
* **Responsable de la recette** : Ismael

---

## 1. Authentification & Sécurité

| ID | Scénario testé | Résultat attendu | Statut (OK / KO) | Commentaire |
| :--- | :--- | :--- | :--- | :--- |
| AUTH-01 | Connexion avec identifiants valides | Obtention du token JWT (ou défi OTP 6 chiffres sur nouvel appareil `TrustedDevice`) et redirection vers le tableau de bord du rôle | [ ] | |
| AUTH-02 | Connexion avec mot de passe invalide | Message d'erreur clair en français, aucun token délivré (`401`) | [ ] | |
| AUTH-03 | Accès à une route protégée sans token | Refus d'accès (`401`) et redirection vers `/login` | [ ] | |
| AUTH-04 | Accès cross-rôle / IDOR (ex. parent → admin, binôme/élève tiers) | Refus d'accès (`403 Forbidden` ou `404` sur ressource filtrée) et `RoleGuard` vers `/dashboard` | [ ] | |
| SEC-01 | Accès HTTP (`http://jementore.fr`) | Redirection automatique vers HTTPS (`https://jementore.fr`) | [ ] | |
| SEC-02 | Contrôle Django production (`manage.py check --deploy`) | Aucune erreur bloquante, `DEBUG=False`, `SECRET_KEY` dédiée, `ALLOWED_HOSTS` strict | [ ] | |
| SEC-03 | Vérification `fail2ban` (`sshd`), UFW et throttling | Services actifs, bannissements opérationnels, limitation de débit sur `/api/auth/` (`429`) | [ ] | |
| SEC-04 | Exposition PostgreSQL (`ss -tlnp`) & clés OCI | Écoute PostgreSQL uniquement en local (`127.0.0.1:5432`), clé OCI et `.env` en `chmod 600` | [ ] | |
| SEC-05 | Upload de fichiers (`Avatar`, `Partner.logo`, `Testimonial.photo`) | Images PNG/JPG/WebP <= 5 Mo acceptées ; SVG et faux fichiers rejetés (`400`) | [ ] | |

---

## 2. Parcours Métiers Principaux

| ID | Scénario testé | Résultat attendu | Statut (OK / KO) | Commentaire |
| :--- | :--- | :--- | :--- | :--- |
| MET-01 | Tableau de bord Famille | Affichage des séances, objectifs pédagogiques et carnet de liaison | [ ] | |
| MET-02 | Tableau de bord Bénévole / Mentor | Planification des séances, évaluation post-séance (checklist problèmes/positifs + carnet de liaison) et attestation PDF | [ ] | |
| MET-03 | Tableau de bord Coordinateur | Suggestions de matching, création/réattribution des binômes, modération et suivi `SessionFeedbackTab` | [ ] | |
| MET-04 | Tableau de bord Safeguarding | Consultation et traitement confidentiel des signalements (`SIG-XXXXXX`) selon droits stricts | [ ] | |
| MET-05 | Tableau de bord Administration (`AdminControlDashboard`) | Pilotage global, tableau `UsersTab`, services `systemd`, logs (`ERR-...`) et notes `SessionFeedbackTab` | [ ] | |
| MET-06 | Onglet Dons (`DonationsTab`) & page `/faire-un-don` | Promesse publique enregistrée en `PLEDGED` ; tableau interne des dons, encaissement et notes cohérents | [ ] | |
| MET-07 | Inscription guichet / téléphone (`Nouvelle inscription / Famille & Élève`) | Un coordinateur ou bénévole habilité (`can_register_families=True`) crée un dossier même sans e-mail parent (`created_by` tracé) ; une double saisie identique (`tél normalisé + nom/prénom + année scolaire`) est bloquée (`409`) | [ ] | |
| MET-08 | Import massif CSV Familles & Élèves (`/api/pedagogy/intake/import/`) | Dédoublonnage sans doublon créé ; aucun e-mail ni alerte OCI déclenché en rafale tant que la case `send_welcome_notifications` reste décochée | [ ] | |

---

## 3. CMS & Pop-up d'annonce

| ID | Scénario testé | Résultat attendu | Statut (OK / KO) | Commentaire |
| :--- | :--- | :--- | :--- | :--- |
| CMS-01 | Activation d'un pop-up dans l'admin Django (`AnnouncementPopup`) | Le pop-up s'affiche sur le site via `GET /api/core/popups/active/` selon l'audience et la priorité | [ ] | |
| CMS-02 | Fermeture du pop-up par l'utilisateur (bouton ou touche `Escape`) | Le pop-up ne réapparaît pas au rechargement (`localStorage`/`sessionStorage` selon `frequency`), sauf si `updated_at` change | [ ] | |
| CMS-03 | Pop-up inactif ou hors plage de dates (`start_at` / `end_at`) | Aucun pop-up affiché | [ ] | |
| CMS-04 | Modération des soumissions publiques (témoignages, missions, partenaires) | Enregistrement en attente (`is_published=False` / `PENDING` / `is_active=False`) jusqu'à validation admin/coordinateur | [ ] | |

---

## 4. Notifications & Tâches planifiées

| ID | Scénario testé | Résultat attendu | Statut (OK / KO) | Commentaire |
| :--- | :--- | :--- | :--- | :--- |
| NOTIF-01 | Envoi e-mail transactionnel (SMTP / OCI Email Delivery) | E-mail reçu correctement (en-têtes SPF/DKIM, logo JeMentore, contenu HTML/texte) et e-mail masqué dans les logs | [ ] | |
| NOTIF-02 | Commande `send_session_reminders` (`cron */15`) | Exécution sans erreur (`--dry-run` puis réel), rappels jour J & post-séance sans doublon | [ ] | |
| NOTIF-03 | Commande `send_scheduled_celebration_emails` (`cron` quotidien) | Exécution sans erreur pour les règles activées (`is_enabled=True`), aucun doublon (`AutomatedEmailDispatchLog`) | [ ] | |
| NOTIF-04 | Alerte interne (OCI Notifications / ONS) | Réception de l'alerte sur le topic configuré (`tech`, `safeguarding`, `coordination`, `admin`) | [ ] | |

---

## 5. Gouvernance Territoriale & Ergonomie UI

| ID | Scénario testé | Résultat attendu | Statut (OK / KO) | Commentaire |
| :--- | :--- | :--- | :--- | :--- |
| TERR-01 | Cloisonnement Bureau Municipal (`CITY_MANAGER`) | Consultation limitée aux élèves/mentors ayant `origin_city` vérifiée de la ville ; rejet `403` sur tout filtre `island_id`/`city_id` hors ressort | [ ] | |
| TERR-02 | Périmètre Bureau Insulaire (`ISLAND_MANAGER`) | Accès à toutes les villes de son île, visa des rapports municipaux et rejet `403` sur les autres îles | [ ] | |
| TERR-03 | Rattachement des anciens dossiers (`ADMIN`) | Liste `unassigned-origins` consultable ; aucune ville d'origine attribuée automatiquement sans validation manuelle | [ ] | |
| TERR-04 | Interface Coordination, Mentor & Navbar | Rendu clair lisible sur `CoordinatorDashboard` (tiroir latéral bénévole sous navbar), `VolunteerDashboard`, `HomePage` et menu compte unique dans `Navbar` | [ ] | |

---

## 6. Décision de livraison

* [ ] **Validé sans réserve**
* [ ] **Validé avec réserves mineures** (voir commentaires ci-dessus)
* [ ] **Refusé — corrections bloquantes requises**

**Signature :** ___________________________
