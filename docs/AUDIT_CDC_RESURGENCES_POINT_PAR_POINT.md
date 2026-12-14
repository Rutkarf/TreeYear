# Audit de conformité — Cahier des charges « Gestionnaire de tâches » (Resurgences)

| | |
|---|---|
| Projet audité | `dev/Resurgences/TreeYear` — commit `f95274f` (« TreeYear Resurgences to-do list… ») |
| Référentiel | `Téléchargements/cahier-des-charges-gestionnaire-de-tache.pdf` (Resurgences, 111 rue Consolat, 13001 Marseille) — §1 à §13, RG01–RG13, T01–T12 |
| Date / méthode | 14 décembre 2026 — lecture du code source + **recette live de l'API** (23 contrôles exécutés contre le backend réel, DB SQLite sauvegardée puis restaurée à l'identique, SHA-256 vérifié) + suites de tests livrées (backend 15/15, frontend 75/75) |
| Rôles | Contrôle professeur (exigences pédagogiques §2) et product owner (recette §10, livrables §12) |

> **Limites de l'audit** : T12 (rendu visuel) et le responsive sont vérifiés par le code/CSS et les tests front, pas par navigation navigateur dans cette passe. Aucun test MySQL/MariaDB ni pentest du shell/Jarvis n'a été exécuté.

---

## Verdict global

**Le socle obligatoire du CDC est fonctionnellement respecté et prouvé en conditions réelles** : inscription, connexion/déconnexion, CRUD complet isolé par utilisateur, statuts/priorités imposés, filtres, protection des pages privées côté API, hachage des mots de passe, contrôle de propriété côté serveur. Les 12 scénarios T01–T12 passent (T08/T09/T11/T12 avec les précisions du §8 ci-dessous).

**En revanche, le projet n'est pas « 100 % conforme au pied de la lettre »** pour quatre raisons à arbitrer avant signature :

1. **Écart de stack assumé** (§2/§8 du CDC) : pas de PHP « pages + formulaires HTML + PDO » littéral, mais une SPA Angular 22 + API REST CodeIgniter 4 (requêtes liées du query-builder, échappement Angular). Équivalence fonctionnelle réelle, mais les objectifs pédagogiques sont masqués par les frameworks — décision jury/PO, pas un bug.
2. **Défaut de validation serveur prouvé en live** : une `due_date` invalide (`"pas-une-date"`) est acceptée en 201 et stockée telle quelle (§2 « valider les données côté serveur », §4.9).
3. **Accès direct par URL** `/tasks/:id/edit` et `/tasks/:id` ouverts hors navigation depuis le tableau : le formulaire n'est **pas pré-rempli** (contexte `null` forcé par `ShellComponent.syncRouteDrawer()`), alors que l'édition depuis la liste l'est correctement (§4.5 partiellement tenu).
4. **Non-régression non livrée** : aucun des tests T01–T12 n'est automatisé dans les suites livrées (voir §10) ; le livrable SQL est un dump **SQLite**, alors que le README annonce MySQL/MariaDB en production.

**Recommandation PO** : acceptation fonctionnelle du cœur (T01–T12 verts en live), **signature « conforme » sous réserves** — corrections D1, D2, D6, D7 du §11 avant soutenance/livraison formelle.

---

## 1. Présentation et objectifs (§1–§2)

| Exigence CDC | Statut | Preuve |
|---|---|---|
| Application web de gestion de tâches personnelles, compte + tâches propres | ✅ | `apps/frontend` (Angular 22 SPA) + `apps/backend` (CodeIgniter 4.7, API JSON, sessions PHP par cookie) |
| CRUD | ✅ | `TasksController` create/index/show/update/delete + `TaskModel` |
| Formulaires HTML + validation côté serveur | ⚠️ Partiel | Formulaires Angular (équivalent) ; validation serveur réelle sur titre/statut/priorité/email/longueur du mot de passe — **mais pas sur `due_date`** (défaut D1 prouvé en live) |
| Base relationnelle PHP + **PDO** | ⚠️ Équivalent, non littéral | Aucune classe PDO dans `apps/backend/app` ; CI4 Query Builder/Model (requêtes liées) sur SQLite3 en dev, éventuel mysqli en prod. Les 4 seuls `query()` bruts sont du DDL statique dans la migration Package C, sans entrée utilisateur |
| Inscription/connexion + sessions PHP | ✅ | `AuthController` (§4.1/4.2) ; session cookie serveur, régénération à la connexion (`session()->regenerate(true)`) |
| Règles métier simples | ✅ | RG01–RG13 (§5 ci-dessous) |
| Sécurité de base (hash, requêtes préparées, droits) | ✅ (équivalents frameworks) | §8 ci-dessous |
| Interface responsive et lisible | ✅ (statique) | Media queries multiples (`styles.css`, `task-board.component.css`) ; audit responsive livré dans `docs/responsive-audit-2026-12-14.md` et captures 20 tailles. Non re-vérifié au navigateur dans cette passe |

## 2. Utilisateurs (§3)

| Exigence | Statut | Preuve |
|---|---|---|
| Visiteur non connecté : inscription/connexion seulement | ⚠️ | API : oui (401 sur tout le groupe `tasks`). Front : les routes `/tasks/*`, `/treeyear/*` sont gardées (`authGuard`), **mais `/dashboard` et `/desktop` n'ont pas de `canActivate`** (`app.routes.ts:7-23`) — l'anonyme y voit le shell (sans données : `TasksService.load()` court-circuite, intercepteur 401 → `/login`, panneau « Connectez-vous (RG02/T11) » dans le drawer). Données protégées, redirection littérale T11 non garantie sur accès direct (D3) |
| Utilisateur connecté : tableau de bord | ✅ | `/dashboard` + préface ToDoList + task-board |
| Isolation par utilisateur | ✅ | `user_id` de session uniquement (le `user_id` du corps est ignoré à la création), vérifications serveur à chaque accès (prouvé T10) |
| Extension hors CDC : Jarvis LLM et shell Linux sandboxé **publics sans compte** | ➕/⚠️ | `Routes.php:24-29, 48` — au-delà du modèle §3 (« visiteur = inscription/connexion »). À faire valider en revue sécurité PO (D11) |

## 3. Fonctionnalités obligatoires (§4)

### 4.1 Inscription
✅ pseudo + e-mail + mot de passe (`register.component.ts`, drawer auth, `AuthController::register`) · ✅ e-mail unique refusé 409 `EMAIL_TAKEN (RG01)` — **prouvé en live, y compris en casse différente** · ✅ `password_hash(PASSWORD_DEFAULT)` (`AuthController.php:40`) · ✅ messages d'erreur clairs · ⚠️ **confirmation du mot de passe absente** (ni front ni API) — le CDC la conditionne (« *si ce champ est prévu* ») : non-conformité non bloquante, recommandation UX (D4) · ➕ mot de passe ≥ 8 imposé serveur (422 prouvé).

### 4.2 Connexion / déconnexion
✅ e-mail + mot de passe, `password_verify()` (`AuthController.php:88`), session créée et régénérée (`:123`), `session()->destroy()` à la déconnexion (`:172`, prouvé en live : 401 après logout), accès privé interdit sans session (`AuthFilter` + groupe de routes `auth`, 401 prouvé). ➕ au-delà du CDC : journalisation des tentatives et rate-limit (10 échecs/15 min par e-mail). *Nit* : le rate-limit est testé avec `&& ! $ok` — une bonne réponse après ≥10 échecs passe quand même.

### 4.3 Création d'une tâche
✅ Tous les champs du tableau §4.3 : `title VARCHAR(120) NOT NULL`, `description TEXT NULL`, `status/priority VARCHAR` avec défauts, `due_date DATE NULL`, `user_id` FK `CASCADE` (migration Package A). ⚠️ Statut/priorité ne sont **pas** des `ENUM`/CHECK en base : l'intégrité RG10/RG11 est applicative (contrôleur). ❌ `due_date` non validée en format (D1 : `"pas-une-date"` → 201, stocké tel quel en SQLite ; en MySQL ce serait une erreur 500 probable — pire). *Nit* : titre tronqué silencieusement à 120 caractères plutôt que rejeté.

### 4.4 Consultation
✅ Titre/statut/priorité/échéance affichés (vue tableau complète ; liste : badges + chips ; kanban : statut = colonne). ✅ Tâches terminées identifiables (`class done` : opacité/bordure verte, `task-board.component.css`). ⚠️ Message « aucune tâche » présent en vues liste/tableau (`task-board.component.html:53-58`) mais **absent de la vue kanban par défaut** (chaque colonne affiche « Empty »).

### 4.5 Modification
✅ Titre/description/statut/priorité/échéance modifiables · ✅ contrôle de propriété serveur avant modification (403 RG05 prouvé) · ✅ **pré-remplissage depuis la liste** (`DrawerComponent.openCreate()` copie le contexte ; édition inline préface `persoEdit…` également pré-remplie) · ❌ **lien direct/refresh sur `/tasks/:id/edit`** : `ShellComponent` appelle `drawer.show('task-form', null, …)` → formulaire vide, aucune tâche chargée par l'ID de l'URL (D2).

### 4.6 Suppression
✅ Suppression définitive (`DELETE` + `model->delete`, ligne absente en DB prouvée en live) · ✅ confirmation avant suppression (`confirm()` drawer + préface, les deux chemins) · ✅ propriété vérifiée serveur (403 RG06 prouvé). ➕ Archivage doux en bonus (API + champ `archived`, mais aucun bouton front).

### 4.7 Statuts / 4.8 Priorités
✅ `A_FAIRE · EN_COURS · TERMINE` et `BASSE · MOYENNE · HAUTE` — constantes partagées (`TaskModel::STATUSES/PRIORITIES`), validées en création **et** en modification (422 prouvés), select du formulaire, filtres front et API. ⚠️ Libellés affichés en **anglais** (« To do / In progress / Done », « Low/Medium/High ») dans le board, mais **codes bruts** (`A_FAIRE`…) dans les `<option>` du formulaire drawer : incohérence cosmétique vis-à-vis d'un CDC rédigé en français (D10).

### 4.9 Date limite
✅ Facultative · ✅ affichée dans la liste · ✅ retard signalé visuellement : `isOverdue()` (date < jour `Europe/Paris`, statut ≠ terminé) + classe CSS `overdue` + mention « overdue · T12 » — **prouvé en code** ; les données retardées sont bien retournées par l'API (vue live T12-data). ❌ Voir D1 sur la validation du format.

## 4. Règles de gestion (§5) — RG01–RG13

| Règle | Verdict | Preuve |
|---|---|---|
| RG01 e-mail unique | ✅ | Index unique DB + contrôle applicatif 409 (live, casse incluse) |
| RG02 connecté pour gérer | ✅ | `AuthFilter` 401 (live) + guard front + intercepteur |
| RG03 une tâche → un utilisateur | ✅ | `user_id` NOT NULL + FK CASCADE |
| RG04 plusieurs tâches / utilisateur | ✅ | Prouvé en live (2 tâches user A) |
| RG05 modification des siennes seules | ✅ | 403 live (utilisateur B) |
| RG06 suppression des siennes seules | ✅ | 403 live (utilisateur B) |
| RG07 titre obligatoire | ✅ | 422 live (création + modification) |
| RG08 statut obligatoire | ✅ | Défaut `A_FAIRE` + liste blanche |
| RG09 priorité obligatoire | ✅ | Défaut `MOYENNE` + liste blanche |
| RG10 statuts limités | ✅ | 422 live sur statut invalide |
| RG11 priorités limitées | ✅ | 422 live sur priorité invalide |
| RG12 date limite facultative | ✅ | Colonne nullable, `''` → `null` |
| RG13 terminée visible jusqu'à suppression | ✅ | `forUser()` ne filtre que `archived = 0` |

**13/13 règles tenues** (l'application des listes RG10/RG11 est applicative, pas contrainte DB).

## 5. Pages et parcours (§6–§7)

Inscription ✅ (`/register`, alias `/inscription`) · Connexion ✅ (`/login`, alias `/connexion`) · Tableau de bord ✅ (`/dashboard`, shell desktop unique, responsive par CSS) · Ajouter ✅ (`/tasks/new` → drawer formulaire) · Modifier ✅ depuis la liste (pré-rempli), ⚠️ par URL directe (D2) · Détail ✅ (drawer `task-detail`, facultatif au CDC). Alias FR historiques conservés.

Parcours §7 : étapes 1–7 et 9–10 ✅ (avec inscription qui connecte immédiatement, raccourci accepté) · étape 8 « filtres JavaScript » ✅ (signaux `filtered()` statut + priorité, en plus des filtres serveur).

## 6. Sécurité minimale (§8)

| Exigence CDC | Verdict |
|---|---|
| Mot de passe jamais en clair + `password_hash()` | ✅ littéral — vérifié en DB live : `$2y$12$…`, jamais égal au mot de passe |
| `password_verify()` à la connexion | ✅ littéral (`AuthController.php:88`) |
| Requêtes préparées PDO | ⚠️ équivalent : aucune injection possible via le Model/Query Builder CI4 (liés) ; pas de PDO littéral |
| `htmlspecialchars()` à l'affichage | ⚠️ équivalent : API JSON + interpolation Angular échappée ; **zéro** `[innerHTML]`/`bypassSecurityTrust` dans le code applicatif (grep) |
| Contrôle de session sur pages privées | ✅ `AuthFilter` (API) + `authGuard` (front, sauf D3) |
| Propriétaire contrôlé côté serveur | ✅ chaque action tâche/re-vérifie `user_id` (403/404 prouvés) ; `user_id` du corps ignoré |
| Ne jamais faire confiance aux identifiants URL/formulaire | ✅ (même preuve ; l'ID de tâche est re-validé contre le propriétaire) |
| ➕ CSRF | Filtre CI4 sur POST/PUT/PATCH/DELETE + jetons gérés par l'intercepteur front (retry unique sur 403 CSRF) — au-delà du CDC |

## 7. Interface attendue (§9)

✅ Barre de navigation avec marque « Resurgences » (shell nord) · ✅ bouton d'ajout visible (« + Tâche » dans le board, « + Create task » dans le drawer — libellés FR/EN mélangés) · ✅ liste / tableau / cartes kanban · ✅ badges statut/priorité · ⚠️ boutons Modifier/Supprimer **icônes seules** (nom accessible présent via `aria-label`/`title` : « Modifier… »/« Supprimer… », mais pas de texte visible — moins lisible pour un débutant que le CDC) · ✅ zone de filtres identifiable (statut + priorité) · ✅ responsive (media queries 575–1400 px+, pas de layout mobile séparé mais copie fluide du desktop).

## 8. Scénarios de recette (§10) — exécutés en live contre l'API réelle

| Test | Résultat live |
|---|---|
| T01 inscription valide | ✅ 201 |
| T02 même e-mail | ✅ 409 `EMAIL_TAKEN` (même en majuscules) |
| T03 bons identifiants | ✅ 200 + session |
| T04 mauvais mot de passe | ✅ 401 message d'erreur |
| T05 créer une tâche | ✅ 201, visible en liste |
| T06 modifier | ✅ 200, valeurs relues correctes |
| T07 supprimer | ✅ 200, absente liste **et** DB (0 ligne) |
| T08 filtre terminées | ✅ front (`filtered()`) + API `?status=TERMINE` |
| T09 filtre priorités hautes | ✅ front + API `?priority=HAUTE` |
| T10 modifier tâche d'autrui | ✅ 403 PATCH / 403 DELETE / 404 GET, liste de B vide des tâches de A |
| T11 accès sans connexion | ✅ API 401 ; ⚠️ front : page `/dashboard` sans guard (D3), données inaccessibles |
| T12 date dépassée | ✅ données API + logique/CSS front `overdue` (non photographié navigateur) |

**Bilan live : 23/23 contrôles OK** (dont extras : mot de passe <8 → 422, titre vide → 422, statut/priorité invalides → 422, logout → 401 ensuite, hash `$2y$` en DB). **Seul écart live : `due_date="pas-une-date"` acceptée en 201 (D1).**

Suites livrées : backend **15/15** (PHPUnit, sortie 1 uniquement pour « no code coverage driver »), frontend **75/75** (12 fichiers). ⚠️ **Aucun test T01–T12 n'y est automatisé** : côté backend, ni `AuthController` ni `TasksController` ne sont couverts (tests génériques CI4 + librairies TreeYear/shell) ; côté front, aucun spec sur `tasks.service`/`task-board`/auth. La CI backend ne lance d'ailleurs que le lint PHP + `spark routes`, pas PHPUnit (D7).

## 9. Fonctionnalités bonus (§11)

| Bonus | Statut |
|---|---|
| Recherche par mot-clé | ❌ absente (aucun champ dans le board) |
| Tri par date/priorité | ⚠️ tri fixe serveur par échéance ; pas de choix utilisateur |
| Compteur par statut | ✅ compteurs sur les colonnes kanban |
| Barre de progression % terminé | ❌ absente |
| Mode sombre | ❌ pas de bascule (thème spatial sombre par défaut) |
| Catégories/étiquettes | ⚠️ API complète (`/tags`, `task_tags`) mais **aucun usage front** |
| Archivage vs suppression | ⚠️ endpoint + champ présents, aucun bouton front |
| Glisser-déposer du statut | ✅ kanban pointeur + flèches clavier + swipe |
| AJAX/Fetch sans rechargement | ✅ HttpClient partout |
| API REST | ✅ c'est l'architecture même |

## 10. Livrables attendus (§12)

✅ Code source complet (monorepo `apps/`, dépôt Git propre — `git status` vierge après audit) · ⚠️ SQL : `database.sql` (dump **SQLite**, syntaxe `AUTOINCREMENT`) + 3 migrations CI4 régénératrices ; le README annonce « MySQL/MariaDB (production) » mais le dump fourni n'est pas importable tel quel sur MySQL et aucun test MySQL n'est livré (D6) · ✅ README d'installation complet (backend + frontend, variables d'environnement, commandes) · ✅ compte de démonstration seedé (`demo@resurgences.local`, documenté et pré-rempli au login) · ⚠️ hygiène Git : `.env` et DB bien ignorés, mais **16 fichiers `ci_session*` suivis par Git** dans `apps/backend/public/null/` malgré le `.gitignore` (D8) · ✅ documentation extensive dans `docs/` (Merise, CDC détaillés, audits antérieurs).

## 11. Écarts et défauts priorisés (à traiter avant signature « conforme »)

| # | Priorité | Écart | Correction attendue |
|---|---|---|---|
| D1 | **P1** | `due_date` non validée serveur (live : 201 sur `"pas-une-date"`, stockée brute) | Valider `Y-m-d`/DateTime en création **et** modification, rejet 422 ; test de recette ajouté |
| D2 | **P1** | `/tasks/:id/edit` et `/tasks/:id` en accès direct : contexte `null`, formulaire vide / détail absent | Charger la tâche par ID depuis la route (ou rediriger vers le board avec contexte) ; pré-remplir |
| D6 | **P1** | Livrable SQL SQLite vs cible MySQL annoncée au README ; dump non importable MySQL | Trancher la cible avec le jury ; fournir le SQL de la cible réelle (et le tester) |
| D7 | **P1** | T01–T12 non automatisés ; CI backend sans PHPUnit | Intégrer la recette live (feature tests API + specs front CRUD) dans la CI |
| D3 | P2 | `/dashboard` et `/desktop` sans `authGuard` front (données protégées, redirection T11 littérale non garantie) | Ajouter `canActivate: [authGuard]` sur ces routes |
| D4 | P2 | Pas de champ confirmation du mot de passe (CDC conditionnel) | Ajouter le champ + contrôle front/serveur (bonne pratique) |
| D5 | PO | Stack littérale PDO/formulaires HTML non respectée (équivalent Angular+CI4) | Faire valider l'équivalence et les objectifs §2 par le jury/PO avant soutenance |
| D8 | P2 | 16 sessions suivies par Git (`public/null/ci_session*`) | `git rm --cached`, vérifier l'historique |
| D9 | P2 | CRUD front implémenté 3 fois (drawer, préface ×2) — déjà signalé dans `docs/PLAN_TODOLIST_UNIQUE_COMPONENT.md` | Converger vers un composant unique |
| D10 | P2 | Libellés statut/priorité EN dans le board, codes bruts FR dans le formulaire | Harmoniser (FR ou EN, choix PO) |
| D11 | P2 | Shell Linux + Jarvis LLM publics hors modèle §3 | Revue sécurité dédiée ou désactivation avant livraison cliente |
| D12 | P3 | Message « aucune tâche » absent en vue kanban (défaut) ; boutons icônes seuls ; titre tronqué silencieusement ; GET 404 vs PATCH/DELETE 403 incohérents ; pas de régénération de session à l'inscription | Ajustements cosmétiques/robustesse |

## 12. Conclusion PO / professeur

Le **cœur du cahier des charges est livré et fonctionne** : un utilisateur crée un compte, se connecte, et gère ses tâches en CRUD avec statuts, priorités, échéances, filtres et isolation réelle entre comptes — le tout avec une sécurité de base (hash, sessions, CSRF, droits serveur) au niveau, voire au-dessus, de l'exigence. Les tests T01–T12 passent en réel.

Le projet **dépasse très largement le périmètre pédagogique** (scène 3D, économie M4T3R, défis, 87 600 créneaux, shell Linux, assistant vocal) : impressionnant, mais ce dépassement ne doit pas masquer les quatre réserves P1 ci-dessus, dont deux sont de vraies non-conformités du CDC (validation de date, pré-remplissage par URL) et deux sont des risques de recette (SQL cible, absence de tests automatisés T01–T12).

**Décision proposée** : *accepté avec réserves* — corriger D1/D2 (correctifs courts), trancher D5/D6 avec le jury, automatiser D7, puis signer « conforme au cahier des charges » en séance de recette.
