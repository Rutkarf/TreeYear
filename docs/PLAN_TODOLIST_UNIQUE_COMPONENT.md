# Plan express — Exercice Resurgences terminé dans le seul composant ToDoList

**Date** : 12.12.2026 · **Repo** : `/home/rutkarf/dev/Resurgences/TreeYear`
**Contrainte** : finir et réussir l'exercice **dans `app-todolist-preface`**, en réutilisant
l'architecture existante (services Angular + API CI4). Aucune nouvelle route, aucun nouveau
service, aucun nouveau backend. Le dashboard/drawer existants restent en place comme vues
spatiales avancées, ils ne sont plus obligatoires pour réussir l'exercice.

---

## 1. Demande Resurgences retrouvée (réanalyse)

Source de vérité : `docs/CDC_TreeYear_ToDoList4Resurgences.md` (v1.0, 07.12.2026, 18 pages),
complétée par la vision `docs/CDC_Resurgences_2027.md`. Double contrat :

| Couche | Contenu | Statut recette |
|--------|---------|----------------|
| **A — Socle CRUD (obligatoire)** | Inscription, connexion, tâches isolées par utilisateur, filtres statut/priorité, échéance dépassée visible, sécurité serveur | **T01–T12 verts + RG01–RG13** (go/no-go) |
| **B — Surcouche TreeYear** | Année en blocs 5+1 (87 600), faucet M4T3R idempotent, multijoueur (Skuad/ligues/guilde), spatial Three.js, PWA, exports | Phases 3–4, après le socle |

Exigences métier du socle (CDC p.08–11) : champs tâche `titre* · description · statut* ·
priorité* · date limite (facultative) · propriétaire FK` ; statuts `À faire / En cours /
Terminé` ; priorités `Basse / Moyenne / Haute` ; suppression avec confirmation ;
tâche terminée toujours visible (RG13) ; parcours §7 en 10 étapes ; responsive
375 / 768 / 1280 ; charte Baltique `#1A598C` · Gris `#737A85` · Or `#D9B340`.

---

## 2. Ce que le composant ToDoList fait aujourd'hui — et ne fait pas

Composant audité : `apps/frontend/src/app/preface/todolist-preface.ts` (100 lignes) +
`.html` (233) + `.css` (838) + `todolist-pricing.ts`. C'est une **préface marketing + auth**,
pas l'exercice : elle émet `proceed` / `skipLab` et laisse l'utilisateur partir ailleurs.

| # | Point CDC | Résolu aujourd'hui où ? | Dans `app-todolist-preface` seul ? | Écart à combler dans le composant |
|---|-----------|--------------------------|--------------------------------------|-----------------------------------|
| 1 | T01 inscription / T02 e-mail doublon | `AuthService.register()` + API | ✅ Oui (formulaire register, erreur affichée) | — |
| 2 | T03 connexion / T04 mauvais mdp | `AuthService.login()` + API | ✅ Oui | — |
| 3 | T11 sans session → pas de tâches | `TasksService.load()` garde anonyme + `authGuard` | ⚠️ Partiel : aucun appel tâches, mais aucun message « connecte-toi pour tes tâches » ni bouton déconnexion | Ajouter état déconnecté explicite + logout |
| 4 | T05 créer une tâche | `DrawerComponent.saveTask()` (formulaire drawer) | ❌ Non | **Formulaire inline** (titre/statut/priorité/échéance/description) branché sur `TasksService.create()` |
| 5 | Consultation liste + vide | `TaskBoardComponent` (dashboard) | ❌ Non | **Liste intégrée** sur `TasksService.filtered()` + état vide + compteur |
| 6 | T06 modifier | `DrawerComponent.openCreate()` prérempli | ❌ Non | Mode édition inline, même formulaire prérempli |
| 7 | T07 supprimer + confirmation | `DrawerComponent.deleteFromBoard()` (`confirm()`) | ❌ Non | Suppression inline avec confirmation intégrée (pas `confirm()`) |
| 8 | Détail tâche (facultatif CDC) | `DrawerComponent` cas `task-detail` | ❌ Non | Détail = même panneau en lecture, ou édition directe |
| 9 | T08 filtre terminées / T09 filtre haute | `TaskBoardComponent` → `TasksService.filter/priorityFilter` | ❌ Non | Deux groupes de filtres dans le composant (mêmes signaux) |
| 10 | T12 échéance dépassée visible | `TasksService.isOverdue()` (Europe/Paris) | ❌ Non (fonction existe, jamais affichée ici) | Badge « overdue » + classe rouge |
| 11 | T10 tâche d'autrui refusée | Contrôle propriétaire **serveur** CI4 (`FORBIDDEN`) | ❌ Non testable ici | Afficher l'erreur serveur en toast inline ; recette manuelle 2 comptes |
| 12 | RG07–RG11 validations | API CI4 + `required` drawer | ⚠️ Partiel (auth seulement) | Valider titre non vide côté composant, statuts/priorités par `<select>` fermés |
| 13 | TreeYear bloc courant 5+1 | `DrawerComponent.doApply/doComplete/doClaim` + `TreeYearService` | ❌ Non | Mini-bandeau slot courant : Apply → Done → Claim, solde M4T3R |
| 14 | Faucet idempotent / plafond 240 j / 87 600 an | `POST /api/faucet/claim`, `TreeYearService.claimableSlot()` | ❌ Non | Bouton claim désactivé si déjà claimé ; preuve = message idempotent |
| 15 | Multi, arène, skuad, exports, Three.js stairs | Drawer, `StairsCanvasComponent`, services | ❌ Non — **hors composant volontairement** | Non-goal : atteignables via `proceed`/`skipLab` existants |
| 16 | Promesses pricing (rappels, SSO, audit, SLA…) | `todolist-pricing.ts` (texte) | ❌ Non, et non livrables dans un composant | Marquer « soon » ou retirer ; ne pas vendre ce que l'exercice ne démontre pas |
| 17 | Intuitivité parcours §7 | Age-gate → preface beside inclinée → labo O.V.N.I. → dashboard → drawer | ❌ L'exercice exige 3 écrans et le slug « Passer le labo » | Quand connecté, **les tâches deviennent la zone principale** ; pricing replié en secondaire |

**Verdict** : l'architecture résout déjà ~tout le CDC, mais éclaté en 4 endroits
(preface = auth, task-board = liste, drawer = formulaires/détail, shell = spatial).
L'exercice n'est donc pas *terminable* dans le seul composant ToDoList : un relecteur
qui s'y arrête ne peut ni créer, ni filtrer, ni terminer une tâche, ni claimer un bloc.

---

## 3. Cible : un seul panneau, trois états, zéro nouvelle plomberie

Conserver intacts : inputs/outputs (`show`, `phase`, `cover`, `beside`, `proceed`, `skipLab`),
`DragTiltDirective`, phases `cover/inert`, `AuthService`, `TasksService`, `TreeYearService`,
API CI4, routes. Tout le code ajouté vit dans `todolist-preface.ts/.html/.css`.

```
┌─ app-todolist-preface ────────────────────────────────┐
│ 0. Déconnecté  → auth (existe) + bouton « compte démo »│
│ 1. Connecté    → MES TÂCHES (principal, en premier)   │
│    filtres [Toutes|À faire|En cours|Terminé] [prio…]  │
│    liste filtered() · badge overdue · état vide       │
│    [+ Nouvelle tâche] → formulaire inline             │
│    chaque ligne : Voir · Modifier · Supprimer (conf.) │
│ 2. Bloc TreeYear → slot courant · Apply/Done/Claim    │
│    progress jour /240 · année /87 600                 │
│ 3. Secondaire (replié) → profils/plans gratuits       │
│    + liens existants : O.V.N.I. / arène / exports     │
└───────────────────────────────────────────────────────┘
```

### Changements par fichier (uniquement le trio preface)

**`todolist-preface.ts`** — injecter `TasksService` + `TreeYearService` en plus de `AuthService` :
- `effect()` sur `auth.isLoggedIn()` : si connecté → `tasks.load()`, `ty.loadCurrent()`,
  `ty.loadSlots()` (les services gardent déjà l'anonyme : aucun 401, RG02/T11).
- État local : `editingTask` (null = création), champs `tTitle/tStatus/tPriority/tDue/tDesc`,
  `pendingDelete` (id en attente de confirmation), `showForm`.
- Actions fines : `startCreate()` / `startEdit(t)` / `cancelForm()` / `saveTask()`
  (`create` ou `update` selon `editingTask`, le signal `tasks` se met à jour seul) /
  `askDelete(t)` / `confirmDelete()` (`tasks.remove()`) / `setStatusFilter()` /
  `setPriorityFilter()` (écrivent les signaux existants du service) / `logout()` /
  `fillDemo()` (remplit `demo@resurgences.local`, le mot de passe reste saisi par l'utilisateur
  ou pré-rempli comme le drawer le fait déjà — arbitrage §5).
- TreeYear : `applyNow()` = `ty.apply(id)` puis `ty.start(id)`, `completeNow()`, `claimNow()`
  (même séquence que `DrawerComponent.doApply/doClaim`, plus `auth.setBalance()` après claim).

**`todolist-preface.html`** — nouvelle section « Mes tâches » visible si `auth.isLoggedIn()` :
- Barre filtres : `ALL/A_FAIRE/EN_COURS/TERMINE` + `ALL/BASSE/MOYENNE/HAUTE` (libellés EN
  existants To do/In progress/Done/Low/Medium/High, codes stockés inchangés).
- Liste `@for (t of tasks.filtered(); track t.id)` : badge priorité, statut, `overdue` si
  `tasks.isOverdue(t)`, boutons Voir/Modifier/Supprimer ; confirmation inline
  (« Supprimer « titre » ? [Confirmer] [Annuler] ») ; état vide + CTA première tâche.
- Formulaire inline `@if (showForm())` : mêmes champs/labels que le drawer
  (`for`/`id`, `required` titre, selects fermés RG10/RG11, `type="date"`, textarea),
  erreurs `tasks.error()` en `role="alert"`.
- Bandeau TreeYear : slot courant (`ty.currentSlot()`), boutons Apply/Done/Claim,
  `ty.claimedToday()/240`, `ty.yearProgressPct()` — si pas de slot, bouton recharger.
- Plans : relégués sous les tâches, `details`/accordéon Bootstrap existant, surlignés « soon »
  là où le pricing promet plus que le livrable.
- État déconnecté : message « Tes tâches apparaissent après connexion (RG02) ».

**`todolist-preface.css`** — réutiliser `.panel/.panel-b/.field/.btn-gold` existants :
- `.panel-b` de la section tâches en `overflow:auto` (le beside ≥1200px est en no-scroll
  dur, les paliers <820px masquent déjà des blocs : la liste doit défiler, pas déborder).
- Classes `overdue` (or/rouge charte), `task-row`, états filtres actifs — aucun nouveau
  système de boutons, Bootstrap only (règle workspace).

**Option écartée** : embarquer `<app-task-board>` tel quel — son bouton « + Tâche » appelle
`DrawerService.show('task-form')` et ré-ouvre le drawer global : l'exercice sortirait du
composant. La liste inline ci-dessus réutilise les mêmes signaux sans ce couplage ;
le task-board reste la vue dashboard avancée (kanban/PillzTask inchangés).

---

## 4. Recette dans le composant (critère « exercice terminé et réussi »)

| Test | Geste dans `app-todolist-preface` | Preuve attendue |
|------|-----------------------------------|-----------------|
| T01 | Register (pseudo/email/mdp ≥8) | Session ouverte, section tâches visible |
| T02 | Même e-mail 2ᵉ compte | Erreur `EMAIL_TAKEN` affichée, pas de session |
| T03 | Login bons identifiants | Liste du compte chargée |
| T04 | Login mauvais mdp | Message d'erreur, reste déconnecté |
| T05 | + tâche (titre/statut/priorité) | Apparaît en tête de liste, compteur +1 |
| T06 | Modifier titre/statut | Valeurs enregistrées après reload |
| T07 | Supprimer + confirmer | Disparaît liste + BDD |
| T08 | Filtre Terminé | Seules les terminées (RG10, RG13) |
| T09 | Filtre Haute | Seules les hautes (RG11) |
| T10 | (2 comptes) Modifier l'id d'autrui via l'API | `403 FORBIDDEN` affiché, tâche inchangée |
| T11 | Déconnecté | Aucune tâche, message RG02, aucun 401 console |
| T12 | Échéance hier non terminée | Badge « overdue » visible |
| B-core | Apply → Done → Claim sur slot courant | +1 M4T3R une seule fois, 2ᵉ claim = idempotent |

Non bloquants CDC (bonus p.11) déjà couverts par les services : compteurs, tri par défaut,
archivage API. Hors périmètre composant : OAuth2/Discord, exports DOCX/PPTX (API = JSON/CSV),
multi/skuad/arène, scène Three.js, PWA — existants ailleurs, atteignables par les
outputs actuels, à ne pas dupliquer.

## 5. Points de vigilance avant codage

1. **Hauteur beside** : 838 lignes de CSS gèrent déjà 4 paliers de hauteur qui masquent
   du contenu. Tester 375 / 768 / 1280 + fenêtre courte <820px : la liste tâches doit
   rester atteignable (scroll interne), jamais tronquer auth ou boutons.
2. **Cover/inert** : en mode `cover`, `inert` + `pointer-events:none` doivent rester
   étanches — la nouvelle section ne doit pas capter le geste derrière la scène.
3. **Compte démo** : le drawer pré-remplit les identifiants démo en clair ; la preface
   les a retirés volontairement (« plus d'identifiants en clair dans l'UI »). Décider :
   bouton démo qui remplit seulement l'e-mail, ou rien pour l'exercice (README suffit).
4. **Promesses pricing** : aligner `todolist-pricing.ts` sur le livrable réel ou marquer
   « soon » — sinon l'écart se lit comme un mensonge produit pendant la recette.
5. **Specs** : aucun `*.spec.ts` dans `preface/` aujourd'hui ; ajouter au minimum un test
   de montage connecté qui vérifie liste + création via service mocké.

## 6. Ordre d'exécution express

1. TS : injections + effet session + actions CRUD/filtres/claim (sans toucher au HTML).
2. HTML : section tâches + formulaire inline + bandeau slot.
3. CSS : scroll liste, overdue, états actifs (paliers existants préservés).
4. Pricing : repli + mentions « soon ».
5. Vérification : `cd apps/frontend && npm test` + build ; recette manuelle T01–T12
   sur compte démo seedé (`php spark db:seed TreeYearSeeder` côté backend) ;
   `cd apps/backend && vendor/bin/phpunit` pour T10/RG serveur inchangés.

**Définition de fini** : un relecteur n'ouvre que le panneau ToDoList, s'inscrit ou se
connecte, crée/filtre/modifie/supprime ses tâches, voit l'overdue, termine un bloc 5+1
et claim son M4T3R — sans naviguer vers `/dashboard` ni ouvrir de drawer.

---

## 7. Implémentation 12.12.2026 — tableau Kanban en bas du composant

Intégré dans `todolist-preface.*` (seuls fichiers touchés) : section pleine largeur
**« GitHub Project · Tableau TASK »** sous le split auth/plans, style de la maquette
`docs/TreeYear_Client_Board_GitHubAD.png` (Primer sombre, chips mono), vocabulaire
Merise du dictionnaire : colonnes `COD_STATUS` (MCD `TASK` → MLD/MPD table `tasks`),
cartes `COD_TASK #id` + badge `COD_PRIORITY`, `DAT_DUE`, chips `FK_USER · RG03–RG13`,
`idx_tasks_user_status` sur les en-têtes de colonnes.

Tous les gestes CRUD du CDC se font **au clic ou en drag & drop**, sans quitter le composant :

| Demande CDC | Geste clic | Geste drag & drop |
|-------------|------------|-------------------|
| T05 CREATE | « + Nouvelle tâche » ou « + » d'une colonne → formulaire `LIB_TITLE/COD_STATUS/COD_PRIORITY/DAT_DUE/TXT_DESCRIPTION` → Créer | — |
| READ (liste) | Cartes par colonne + compteurs + filtres pills statut (T08) / priorité (T09) | — |
| T06 UPDATE contenu | Clic sur la carte (ou bouton Modifier) → formulaire prérempli → Enregistrer | — |
| T06 UPDATE statut | Boutons ←/→ de la carte, ou ←/→ clavier sur carte focalisée | **Glisser la carte vers une autre colonne** → `COD_STATUS` mis à jour (optimiste, rollback reload si refus T10) |
| T07 DELETE | Supprimer → confirmation inline RG06 → Confirmer | — |
| T12 overdue | Badge `overdue · T12` + bordure danger si `DAT_DUE` dépassée non terminée | — |
| T11/RG02 | Déconnecté : message RG02, aucun appel tâches | — |
| TreeYear | Bandeau `SLOT_BLOCK` : Apply / Done / Claim +1 M4T3R, `BOL_M4T3R_CLAIMED x/240` | — |

Vérifié : `npm run build` OK (warnings budgets CSS préexistants), `npm test` 27/27 verts.
Reste à valider en navigateur (serveur front arrêté au moment du test, API 8080 répond) :
login démo, drag d'une carte entre colonnes en mode beside incliné, recette T01–T12 complète.
