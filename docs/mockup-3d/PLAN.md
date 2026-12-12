# PLAN — Mockups 3D animés TreeYear (Vue 1 + Vue 2) · surcouche design Apple, charte TreeYear

> Règles utilisateur : (1) Vue 1 — ne rien retirer, surcouche design uniquement.
> (2) Vue 2 — tout intégrer dans les zones blanches centrales accessibles ;
> supprimer uniquement les doublons **visuels** déjà résolus dans la ToDoList
> (aucune information fonctionnelle perdue). Présentation premium type Apple,
> charte TreeYear : Baltic `#1A598C` · Grey `#737A85` · Gold `#D9B340`.

## 0. État réel de l'app (vérifié dans le code, `apps/frontend`)

| Zone Vue 2 (image) | Composant déjà résolu | Fichier |
|---|---|---|
| Nav nord `Desktop/Year/Skuad/Arena`, balance | `bg-shell slot=north` + nav | `features/desktop/desktop.component.html` |
| `TASKS · PERSONAL CRUD` + board | `bg-shell slot=west` + `app-task-board` | idem + `shared/components/task-board/` |
| `AUTH · SESSION` demo_player | `bg-shell slot=ne` | idem |
| `CHAMPIONSHIP` + challenge Rutkarf | `bg-shell slot=east` + `TreeYearService` | idem + `core/services/treeyear.service.ts` |
| `CHAT · SHELL UBUNTU` Merise/PillzBit | `bg-shell slot=sw` | idem |
| `ARENA STATUS · 5+1` | `bg-shell slot=se` | idem |
| `TREEYEAR ACTIONS` (dock) | `bg-shell slot=dock` | idem |
| Fond 3D token field / hexagones | `app-stairs-canvas` + `r4v3-token-field` | `shared/components/stairs-canvas/` |
| Préface Vue 1 (Enter my space, plans Free) | `app-todolist-preface` + pricing (cover parquée derrière, `parkAsCover`) | `preface/todolist-preface.ts`, `todolist-pricing.ts` |
| Drawer OVNI Vue 1 (Taxonomy/Brain Atlas…) | `app-organism-select-drawer` | `organism-select/` |

**Conclusion d'audit :** en Vue 2, tous les panneaux sont déjà fonctionnels.
Le problème de l'image n'est pas le contenu, c'est la superposition :
la préface Vue 1 (cover) et le board fuient en fantômes translucides
derrière les shells Vue 2 et bouchent la zone blanche centrale.

## 1. Redondances visuelles Vue 2 → traitement (une seule instance canonique)

| # | Doublon visible dans l'image | Déjà résolu par | Décision mockup amélioré |
|---|---|---|---|
| R1 | Fantôme préface : `Enter my space`, `Personal · Your tasks…`, plans `Essential/Plus/Duo Free` derrière tout | `todolist-preface` (cover) | **Retirer le fantôme.** L'info survit 1× dans la carte Auth (`Session ouverte · demo_player`). |
| R2 | Filtres tâches ×3 : toggles CRUD (`All/To do/In progress/Done`, `Low/Medium/High`) + filtres Kanban fantômes (`Tous/A_FAIRE…/Priorité/BASSE…`) + `+ Nouvelle tâche` | `app-task-board` (état unique) | **Une seule barre de filtres** canonique dans la carte Tasks ; le formulaire garde uniquement titre/statut/priorité/date + `Create`. |
| R3 | Cartes Kanban fantômes au centre (`COD_TASK #1/#4`, Modifier/Supprimer) entrevues sous Auth/Arena | `app-task-board` (west) | **Intégrées** en mini-board opaque dans la zone blanche, sous le formulaire Tasks. Aucune carte cachée. |
| R4 | Session affichée ×3 : préface `Signed in demo_player`, carte Auth, header | `AuthService` + shell `ne` | Carte Auth détaillée conservée ; header garde la pill balance (contexte nav). Fantôme préface supprimé (cf. R1). |
| R5 | `1,285` répété header (`NBR_M4T3R_BALANCE`) et Championship (`ALL TIME`) | championship stat | **Conservé ×2 volontairement** : pill nav (aperçu) ≠ statistique LB (détail). Ce n'est pas un doublon mort, hiérarchie différente. |

Non-redondant (conservé tel quel, contenu intégral) : boutons retour
`Choose Your O.V.N.I.` / `← Accueil · TreeYear Kanban` / `Accueil spatial`,
formulaire CRUD, carte Auth (PLAYER/PASSWORD/BOL_DEMO, Sign out,
Register·password_hash, OAuth2/Discord), Championship complet (streak 30,
slot `2026-12-12_h00_b0`, day 0/240, year 87 600/87 600, you vs Rutkarf,
`Start CHALLENGE`, wager 1–100, SKUAD/LEAGUE/GUILD), Chat shell Merise,
Arena status 5+1 (`NBR_REWARD = 1`, CLAIMED 0, R4V3chain, AUDIO_REDEEM),
dock Actions (Apply/Claim/Skuad/Guild/Export/PWA/Settings,
PLAYER_SEED, ASSET_3D×10).

## 2. Layout amélioré Vue 2 — « zone blanche centrale accessible »

1920×1080, scène studio claire, champ de tokens 3D en marges uniquement.

- **Fond** : dégradé studio `#F5F7FA → #E9EEF3`, grille d'hexagones jetons
  assombcie en périphérie (bas + côtés), halo menthe/doré central bas.
- **Barre nav flottante** (nord) au-dessus de la zone blanche, ne recouvre rien :
  logo, `Desktop` actif doré, `Year/Skuad/Arena`, pill balance, `TREEYEAR · 2027 · Europe/Paris`, `NAV`.
- **Segment retour** aligné à droite sous la nav : OVNI (sombre), Kanban (doré), Accueil spatial (sombre).
- **Zone blanche centrale** : grande surface blanche arrondie (r=36, ombre douce,
  bordure `#1A598C` 12 %) occupant le centre. Tout le contenu y est **docké opaque,
  sans chevauchement**, grille 3 colonnes :
  - Col. gauche : `TASKS · PERSONAL CRUD` (formulaire + barre de filtres unique + mini-board A_FAIRE/EN_COURS/TERMINE) puis `CHAT · SHELL UBUNTU`.
  - Col. centre : `AUTH · SESSION` puis `ARENA STATUS · 5+1`.
  - Col. droite : `CHAMPIONSHIP` (stats, duel, CTA, wager).
  - Bas pleine largeur dans la zone blanche : dock `TREEYEAR ACTIONS`.
- **Animation** : pièces jetons flottantes en marges (translationY + rotation lente),
  halo pulsant, reflet doré sur les CTA, barre streak animée, curseur chat clignotant,
  parallaxe douce des cartes au survol. Aucun texte animé de façon illisible.

## 3. Vue 1 (rappel) — règle « ne rien retirer »

Composition conservée intégralement : drawer OVNI à gauche (Taxonomy ×3 chaînes,
×/OK, preview, `Continue to O.V.N.I.`), token central, préface ToDoList à droite
(session, profils Free, filtres + Kanban 3 colonnes), nav haut, footer bas.
Surcouche uniquement : cartes verre clair sur fond studio, inclinaison 3D
(`perspective` conteneur + `rotateY/rotateX` cartes + `translateZ` token),
CTA dorés pleins, rayons 28 px, ombres douces.

## 4. Production & limites Figma (vérifié le 2026-12-12)

- Fichier créé : **TreeYear — Mockup 3D Animé Premium**
  https://www.figma.com/design/gzGEpcUmhGgLAk8WfB6Tr6 (plan personnel, à ta demande).
- ⚠️ `use_figma` (écriture canvas) bloqué : quota Starter **20 appels lecture/mois
  déjà consommé**, reset mensuel au cycle de facturation (tous tes plans sont Starter).
  Les outils d'écriture/capture sont exemptés : le mockup est donc produit en
  HTML/CSS 3D local (animation réelle), capturé en PNG 1920×1080, puis importé
  dans le fichier Figma via `generate_figma_design` (capture des couches).
- Quand le quota sera revenu (ou plan Professional+Full/Dev), même fichier :
  transformer la capture en frames prototype Smart Animate / Motion 3D
  (`TRANSFORM_3D_ROTATION_Y` etc.) sans refaire le design.

## 5. Livrables

1. `docs/mockup-3d/PLAN.md` (ce document)
2. `docs/mockup-3d/treeyear-vue2-mockup-3d.html` — mockup Vue 2 animé (source de vérité)
3. `docs/mockup-3d/treeyear-vue2-mockup-3d.png` — rendu 1920×1080
4. Fichier Figma ci-dessus (capture importée)
5. App live : http://localhost:4200 (front) + http://127.0.0.1:8080 (API)
