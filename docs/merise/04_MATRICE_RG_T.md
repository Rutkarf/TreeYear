# Matrice RG / T → attributs Merise v2

**Source de vérité RG/T** : CDC TreeYear p.13–16 + client PDF §5 et §10 (verbatim). 
**v1 erronée** : les libellés RG/T avaient été inventés — **corrigés ci-dessous**.

---

## 0. Verbatim règles de gestion (client)

| RG | Texte intégral | Impact données |
|----|----------------|----------------|
| **RG01** | Une adresse e-mail ne peut appartenir qu’à un seul compte. | `users.email` **UNIQUE** |
| **RG02** | Un utilisateur doit être connecté pour gérer ses tâches. | Session `user_id` · pas d’API TASK anonyme |
| **RG03** | Une tâche appartient à un seul utilisateur. | `tasks.user_id` FK (1,1) |
| **RG04** | Un utilisateur peut posséder plusieurs tâches. | Cardinalité USER (0,n) TASK |
| **RG05** | Un utilisateur ne peut modifier que ses propres tâches. | WHERE user_id=session avant UPDATE |
| **RG06** | Un utilisateur ne peut supprimer que ses propres tâches. | idem DELETE |
| **RG07** | Une tâche possède obligatoirement un titre. | `title` NOT NULL · trim ≠ '' |
| **RG08** | Une tâche possède obligatoirement un statut. | `status` NOT NULL |
| **RG09** | Une tâche possède obligatoirement une priorité. | `priority` NOT NULL |
| **RG10** | Les statuts disponibles sont : À faire, En cours et Terminé. | ENUM `A_FAIRE`\|`EN_COURS`\|`TERMINE` |
| **RG11** | Les priorités disponibles sont : Basse, Moyenne et Haute. | ENUM `BASSE`\|`MOYENNE`\|`HAUTE` |
| **RG12** | La date limite est facultative. | `due_date` NULL OK · signalement UI si overdue |
| **RG13** | Une tâche terminée reste visible tant qu’elle n’est pas supprimée. | Pas de hide auto sur `TERMINE` · delete explicite (ou archive bonus) |

---

## 1. Verbatim recette T01–T12 (CDC p.16)

| ID | Action | Résultat attendu | RG liés | Attributs / tables | Assertion technique |
|----|--------|------------------|---------|--------------------|---------------------|
| **T01** | Compte données valides | Compte créé | — | users.pseudo, email, password_hash, created_at | INSERT OK · hash ≠ clair |
| **T02** | Deux comptes même e-mail | Second **refusé** | RG01 | users.email UNIQUE | contrainte ou 409 |
| **T03** | Bons identifiants | Dashboard | RG02 | email + password_verify · session | session user_id set |
| **T04** | Mauvais mdp | Message d’erreur | — | password_hash | pas de session · login_attempts |
| **T05** | Créer tâche | En liste | RG04,07–09 | title, status, priority, user_id | FK=session · list refresh |
| **T06** | Modifier tâche | Données enregistrées | RG05,07–09 | title, description, status, priority, due_date, updated_at | owner check |
| **T07** | Supprimer | Disparu BDD + liste | RG06 | tasks.id | DELETE owner · confirmation UI |
| **T08** | Filtrer terminées | Seules terminées | RG10,13 | status=`TERMINE` | filtre · terminées **encore en BDD** |
| **T09** | Filtrer priorité haute | Seules hautes | RG11 | priority=`HAUTE` | index (user_id,priority) |
| **T10** | Modifier tâche d’autrui | **Refusé** | RG03,05 | user_id ≠ session | 403/404 · pas d’update |
| **T11** | Dashboard sans connexion | Redirect connexion | RG02 | SESSION absente | middleware auth |
| **T12** | Deadline dépassée non terminée | Identifiable visuellement | RG12 | due_date + status≠TERMINE | classe CSS overdue (dérivé) |

---

## 2. Matrice croisée attributs socle × RG × T

| Attribut | RG | T | Notes |
|----------|----|---|-------|
| users.id | RG02 RG03 RG05 RG06 | T01 T03 T05–T12 | session pivot |
| users.email | **RG01** | T01 **T02** T03 T04 | UNIQUE |
| users.password_hash | §8 sécu | T01 T03 **T04** | password_hash/verify |
| users.pseudo | §4.1 | T01 | |
| users.created_at | — | T01 | |
| users.auth_provider | Multi (ext.) | — | PASSWORD défaut socle |
| tasks.id | RG03–06 | T05–T10 T07 | |
| tasks.user_id | **RG03 RG04 RG05 RG06** | T05–T10 T12 | isolation |
| tasks.title | **RG07** | T05 T06 | |
| tasks.description | §4.3 | T05 T06 | nullable |
| tasks.status | **RG08 RG10 RG13** | T05 T06 **T08** T12 | |
| tasks.priority | **RG09 RG11** | T05 T06 **T09** | |
| tasks.due_date | **RG12** | T05 T06 **T12** | nullable |
| tasks.created_at / updated_at | SQL client | T05 T06 | |
| tasks.archived | bonus §11 | — | n’invalide pas T07 hard delete min. |
| SESSION / CSRF | RG02 · §8 · résilient | T03 T11 | |
| login_attempts | résilient p.15 | T04 | rate-limit |

---

## 3. Sécurité minimale §8 → contrôles (cités)

| Exigence §8 | Couverture Merise / MLD |
|-------------|-------------------------|
| Jamais mdp clair | password_hash NOT plaintext |
| password_hash / password_verify | USER colonnes + T01/T03/T04 |
| PDO préparé | MLD CI4 Models (pas de concat SQL) |
| htmlspecialchars affichage | hors BDD · contrainte front |
| Session avant pages privées | RG02 T11 |
| Owner serveur | RG05 RG06 T10 |
| Ne pas faire confiance aux IDs URL | bind + owner WHERE |
| **CSRF** mutative | session CSRF token |
| **Rate-limit login** | login_attempts |
| **.env hors Git** | hors table · livrable README |
| **HTTPS exposé** | infra |
| **Validation serveur** | CHECK + Model validation |

---

## 4. Pages / parcours §6–7 → entités

| Page / étape | Entités touchées |
|--------------|------------------|
| Inscription | USER |
| Connexion / déconnexion | USER · SESSION · LOGIN_ATTEMPT |
| Dashboard + filtres JS | TASK (status, priority) |
| Ajouter | TASK INSERT |
| Modifier | TASK UPDATE owner |
| Détail (facultatif) | TASK READ |
| Parcours 1→10 CDC | USER+TASK+SESSION boucle complète |

---

## 5. TreeYear — règles produit → attributs (hors RG client, cités)

| Règle produit | Attributs | Test produit (futur) |
|---------------|-----------|----------------------|
| Atome 5+1 · 10/h · 240/j · 87600/an | treeyears.* · slot_blocks work/pause/index | TY-ATOM |
| Bandes SLEEP…PERSO (7) | bands.code · slot_blocks.band | TY-BAND |
| Claim +1 idempotent | faucet_claims.slot_id UNIQUE · amount=1 · m4t3r_claimed | TY-FAUCET |
| Pause ne paye pas | pause_minutes hors earn | TY-PAUSE |
| Wager 1–100 · ≤ balance · ≤ earned_today | challenges.wager · users.m4t3r_* | TY-WAGER |
| Skuad libre · 5% · union | skuads.max_members NULL · ledger · unions | TY-SKUAD |
| Guild ouverte | guild_members | TY-GUILD |
| Discord 12:42 / 18:00 | themes + discord_punches + slot | TY-PUNCH |
| Exports CSV/JSON/DOCX/PPTX | weekly_exports.format | TY-EXPORT |
| Leaderboards 3 scopes | leaderboard_cache.scope | TY-LB |
| minotOR safe · dim 20h | minotor_prefs | TY-MINO |
| 10 assets + audio | assets_3d · audio_redeems | TY-ASSET |
| Seed 26 · adversaire Rutkarf | player_seeds · users.role | TY-SEED |
| Auth OAuth2/Discord | users.auth_provider · oauth_sub | TY-AUTH |
| Name mirror sans domaine | name_mirrors.* | TY-MIRROR |
| Lien TASK↔SLOT | slot_blocks.task_id NULL | TY-UNIFY |

---

## 6. Bonus client §11 (non bloquants socle — cités)

| Bonus | Attributs |
|-------|-----------|
| Recherche mot-clé | FULLTEXT title/description (index optionnel) |
| Tri due/priority | ORDER BY due_date / priority |
| Compteur par statut | agrégat GROUP BY status |
| Barre % terminées | dérivé |
| Mode sombre | préférence UI (hors BDD ou JSN user) |
| Catégories/étiquettes | tags · task_tags |
| Archivage | tasks.archived |
| DnD statut | UPDATE status |
| AJAX / API REST | couche accès · déjà cible TreeYear |

---

## 7. Livrables §12 → artefacts données

| Livrable | Lien Merise |
|----------|-------------|
| Code source | Models ↔ MLD |
| **Fichier SQL** | CREATE + seed MLD §7 |
| README install | .env · PDO · demo |
| Compte démo | users.is_demo seed |
| Git propre | pas de .env / secrets |
| Doc user courte | hors DD |

---

## 8. Checklist conformité dictionnaire

| Item | Statut v2 |
|------|-----------|
| RG01–13 verbatim mappés | OK |
| T01–T12 verbatim mappés | OK |
| Bandes CDC (7) pas inventées | OK |
| Faucet proof_url / tax 5% | OK |
| Skuad ∞ / union / ledger | OK |
| Export DOCX/PPTX | OK |
| Auth OAuth2/Discord | OK |
| Résilience CSRF/rate-limit/demo | OK |
| Omissions v1 listées dans README | OK |

---

## 9. Synthèse couverture

| Périmètre | RG | T | Dictionnaire |
|-----------|----|---|--------------|
| Socle USER/TASK | RG01–13 | T01–T12 | Package A + bonus |
| Sécurité §8 + résilient | — | T03 T04 T10 T11 | LOGIN_ATTEMPT · SESSION |
| TreeYear slots/faucet/multi | produit | TY-* futurs | Package B complet |
| Hors scope confessionnel | — | — | exclu explicitement |
