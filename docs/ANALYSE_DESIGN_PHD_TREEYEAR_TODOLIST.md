# Analyse design niveau PhD — TreeYear ToDoList
## 100 axes d'amélioration visuels, responsive & ergonomiques

> **Périmètre audité** : préface ToDoList (`preface/todolist-preface.*`, pricing),
> planche de tâches (`shared/components/task-board/*`, `task-virtual/*`),
> shells desktop/mobile (`features/desktop|mobile|drawer/*`), système global
> (`styles.css`, `index.html`), scène d'appel et porte-organismes dans la mesure
> où ils encadrent la ToDoList (`shared/age-call-gate/*`, `organism-select/*`,
> `shared/components/stairs-canvas/*`, `star-conquest/*`).
> **Méthode** : inspection du code source + mesures automatisées (comptages CSS,
> ratios de contraste WCAG calculés, estimations de cibles tactiles). Aucune
> donnée d'usage réelle n'étant disponible, les notes sont une **évaluation
> experte heuristique** — pas un résultat d'étude utilisateur (voir axe 100).

---

## 1. Résumé exécutif

TreeYear possède une **identité visuelle réelle et différenciante** : triade
Baltique/Or/Ink en tokens HSL, CTA or en pilule, panneaux sombres « verre »,
scène spatiale 3D (escalier, constellation, Star Conquest), inclinaison
perspective des panneaux latéraux, gamification M4T3R. Le système de tokens
(`--baltic`, `--gold`, `--r-*`, `--dur-*`, `--ty-beside-*`) est une vraie base
de design system.

Le problème central n'est pas le manque de design, c'est un **arbitrage
systématiquement défavorable à la tâche** : la ToDoList — un outil de
production quotidienne à forte fréquence — est présentée dans des enveloppes
spectaculaires (appel téléphonique « jeton », préface tarifaire, tiroir
O.V.N.I., canvas WebGL) qui précèdent, entourent et parfois masquent
l'action simple « créer / voir / clore une tâche ». L'audit quantitatif le
confirme :

| Mesure | Valeur | Seuil de référence |
|---|---|---|
| Tailles de police déclarées < 12 px (0,75 rem) | **125 / 177 (71 %)** | 0 en texte informatif |
| Tailles < 16 px sur champs de saisie | `.field` = 13,1 px | ≥ 16 px (zoom auto iOS Safari) |
| Cible tactile barre d'outils tâches | **≈ 19 px** de haut | 24 px mini WCAG 2.5.8 AA, 44 px visés |
| Cible tactile bouton minute PillzTask | ≈ 18 px | idem |
| `fog-4` sur fond sombre | **3,65:1** | 4,5:1 texte normal (WCAG 1.4.3 AA) |
| Media queries CSS | 65, dont ~15 breakpoints exotiques | jeu canonique resserré |
| `!important` | 314 | → 0 visé par raffinement de spécificité |
| Valeurs `z-index` distinctes | 26 (0 → 50 000) | échelle de couches documentée |
| Blocs CSS dupliqués (préface « beside ») | ~160 lignes × 2 | source unique |
| Familles de polices chargées | 4 (Inter, Orbitron, Roboto, IBM Plex Mono) | 2 (+ mono système) |

**Thèse de l'analyse** : TreeYear ne souffre pas d'un déficit d'invention, mais
d'un déficit de **hiérarchisation au service de la tâche** et de
**consolidation** (une même intention — panneau latéral incliné, badge de
priorité, bouton d'action — réimplémentée à chaque surface avec des valeurs
propres). Les 100 axes ci-dessous sont ordonnés pour traiter d'abord les
blocages d'usage (P0), puis le responsive/tactile (P1), puis la consolidation
du design system et la validation empirique (P2).

---

## 2. Cadre théorique (niveau PhD)

L'analyse mobilise cinq corpus :

1. **Ergonomie cognitive classique** — Fitts (1954, loi temps de pointage :
   temps ∝ log₂(distance/taille de cible)), Hick (1952, temps de choix ∝
   log₂(nombre d'options)), Miller (1956, mémoire de travail), Sweller
   (charge cognitive intrinsèque/extrinsèque/germane), Wickens (ressources
   d'attention multiples — conflit visuel/moteur/geste continu).
2. **Design d'interaction** — Norman (affordances, signifiants, modèle mental,
   visibilité de l'état du système), Nielsen (10 heuristiques, 1994),
   Krug (« Don't make me think »), Gestalt (proximité, similarité, figure/fond).
3. **Interfaces spatiales / immersives** — la profondeur et la rotation
   permanentes en 3D dégradent la lisibilité du texte et la précision de
   pointage (travaux Bowman/LaViola sur les interfaces 3D ; réalité virtuelle
   ≠ réalité augmentée pour du texte : le texte reste un objet 2D planaire par
   nature). Conflit documenté : **geste continu sur le décor vs geste discret
   sur l'objectif** (même ressource motrice sollicitée).
4. **Accessibilité normative** — WCAG 2.2 (W3C, 2023), ISO 9241-210 (conception
   centrée humain), RGAA. Critères clés ici : 1.4.1 (couleur non exclusive),
   1.4.3 (contraste 4,5:1), 1.4.4/1.4.10 (zoom/reflow 200-400 %), 2.4.7 (focus
   visible), 2.5.5/2.5.8 (taille de cible 44/24 px), 4.1.3 (messages de statut).
5. **Lisibilité & vision** — recherche sur la lecture écran (Dyson) : corps
   ≥ 12 px minimum absolu en secondaire, longueur de ligne 45-75 caractères,
   graisses réelles (non synthétisées) ; ~8 % des hommes ont une déficience
   rouge-vert (deutéranopie/protanopie) rendant les couples rouge/vert
   sémantiques actuels (danger vs ok) quasi indiscernables.

Limite assumée : sans journalisation d'usage ni tests participants, les
constats portent sur le **potentiel d'usage déduit du code** — exactement ce
que la recherche en ergonomie appelle une *inspection experte* (pré-étude),
à confirmer par l'axe 100.

---

## 3. Audit quantitatif vérifié

### 3.1 Typographie
- **125 déclarations `font-size` sur 177 sont < 0,75 rem (12 px)** ; 159 < 1 rem.
  La classe utilitaire `.meta` (0,68 rem = 10,9 px) porte dates d'échéance,
  statuts, libellés de champs, erreurs secondaires — c'est-à-dire l'information
  de travail, pas du décor.
- 31 valeurs distinctes relevées (de 0,34 à 2,9 rem) : aucune échelle modulaire.
- `.field` à 0,82 rem (13,1 px) → **zoom automatique iOS Safari au focus**,
  classique déstabilisateur de mise en page mobile.
- `font-weight: 650` (titres de tâches) et `750` (HUD) alors que seules les
  graisses 400/500/600/700 d'Inter sont chargées : graisse **synthétisée** par
  le navigateur, rendu incohérent selon la plateforme.
- **Bug de police de marque** : `.ty-preface__brand` utilise
  `var(--display, Georgia, serif)` (todolist-preface.css:93), mais `--display`
  n'est défini que dans le scope du tiroir O.V.N.I. (styles.css:755). La marque
  « ToDoList » de la préface s'affiche donc en **Georgia**, pas en Orbitron —
  accidental serif vs intended techno display.
- 4 familles chargées : Inter (texte), Orbitron (display, tiroir uniquement),
  Roboto (3 usages dans l'age-call-gate seulement), IBM Plex Mono (via
  `@import` bloquant en tête de styles.css:2, en plus du `<link>` d'index.html).

### 3.2 Couleur & contraste (calculés, fonds sombres réels de l'app)
| Paire | Ratio | Verdict AA texte normal (≥4,5) |
|---|---|---|
| fog-1 / shell | 16,5:1 | ✅ |
| fog-2 / shell | 11,5:1 | ✅ |
| fog-3 / shell | 6,4:1 | ✅ (mais 3,1:1 sur fond clair) |
| fog-4 / shell | **3,65:1** | ❌ — à réserver au décoratif |
| gold / shell | 9,3:1 | ✅ sur sombre, **2,1:1 sur clair** |
| baltic-3 / shell | 6,2:1 | ✅ juste |
| baltic-2 / shell | **3,95:1** | ❌ (bordures d'items : décor OK, texte non) |
| baltic / shell | **2,7:1** | ❌ |
| danger / shell | 6,2:1 | ✅ |
| ink-0 sur bouton or | 9,2:1 | ✅ |

Réserve majeure : le fond « beside » est un dégradé **semi-transparent**
(28 % au centre) posé sur la scène 3D animée — le contraste effectif du texte
y est **variable et non mesurable**, ce qui contredit l'exigence WCAG qui
suppose un fond déterminé.
Autre point : **priorité et état sont aussi codés par la couleur seule**
(bordure gauche rouge=overdue, verte=done, or=MOYENNE) — critère 1.4.1 non
satisfait, et couple rouge/vert invisible en deutéranopie.

### 3.3 Responsive
- 65 media queries ; breakpoints canoniques Bootstrap coexistent avec des
  seuils ad hoc : 340, 360, 640, 700, 720, 860 (hauteur), 900, 1599, 1600, 1823…
- La mécanique « beside » (deux panneaux inclinés flanquant un couloir central
  de 280 px) est **remarquablement documentée et pensée** (variables partagées
  `--ty-beside-*`, paliers inclinaison 12°/14°/6°, repli en cartes empilées
  < 1200 px) — mais elle génère une matrice de cas (largeur × hauteur × ratio ×
  orientation) dont plusieurs cellules se contredisent ou masquent des
  fonctions (PillzTask minutes masquées sous 860 px de hauteur).
- `body { overflow: hidden }` + coquilles fixes `100dvh` + scrolls imbriqués
  (page, panneau, colonne, liste) : risque de **pièges de scroll** et de perte
  du geste au profit du canvas (`touch-action: none` sur cartes et rails).
- Aucune container query : un panneau se compacte selon le viewport entier,
  pas selon sa propre largeur (panneaux latéraux de 23 rem dans le canvas
  spatial, cartes de 46dvh…).

### 3.4 Tactile & gestes
Estimations au pixel (1 rem = 16 px, hauteur de ligne navigateur) :
boutons barre d'outils `task-board` **≈ 19 px**, boutons minute PillzTask
**≈ 18 px**, boutons d'action tâche 👁/✎/✕ ≈ 27 px espacés de 4 px,
knob du rail minutes ≈ 14 px. La loi de Fitts + les seuils WCAG 2.5.8
(24 px) / Apple HIG (44 px) situent l'outil **hors cible** sur mobile, là où
une ToDoList est pourtant majoritairement consultée.
Le drag kanban pose `touch-action: none` sur **toute la carte** : le scroll
vertical de la colonne et le drag entrent en conflit direct.

### 3.5 Dette de design system (mesurée, pas ressentie)
- **314 `!important`** dans les CSS applicatifs.
- todolist-preface.css : le bloc « beside » (~160 lignes, l.263-486) est
  **répété quasi à l'identique** (l.497-696), avec des divergences locales —
  chaque correction doit être faite deux fois, et les deux copies divergent
  déjà (requêtes paysage présentes dans l'une, ratio portrait dans l'autre).
- 26 valeurs `z-index` distinctes (0 à 50 000 : 10009, 30000, 40000…) sans
  échelle nommée.
- Icônes d'action en **emoji/unicode de plateforme** (👁 ✎ ✕ dans task-board et
  task-virtual, glyphes ▶ ✦ ⬡ ⚙ dans le dock mobile) : rendu variable
  (police emoji couleur vs glyphe texte), vocalisation par lecteur d'écran
  imprévisible, signification « œil = voir » ambiguë.
- **Langue mixte** : `lang="en"` dans index.html, mais statuts FR
  (`TERMINE`, `A_FAIRE`, `EN_COURS`), libellés Merise exposés à l'utilisateur
  (`LIB_TITLE`, `COD_STATUS`, `DAT_DUE`), « Sauver », « Tous », « Titre » —
  va-et-vient FR/EN dans le même formulaire (task-virtual).

### 3.6 Points forts à conserver (évidence)
- Tokens couleur HSL dérivés de la triade de marque, échelles rayon/motion.
- Variables partagées `--ty-beside-*` : la bonne intention d'architecture
  existe, elle est simplement dupliquée ensuite en CSS.
- Efforts ARIA réels : `aria-pressed` sur filtres, `aria-label` sur actions
  icônes, `role="alert"` erreurs, `aria-live` comportement drag, skip-link
  mobile, `focus-visible` sur cartes, `inert` pendant les phases transitoires.
- `prefers-reduced-motion` : 11 blocs, inclinaisons neutralisées — bonne base.
- `perfTier` low/full (détection RAM/cœurs/data-saver) : rare et précieux.
- StarConquest en `@defer (on viewport; prefetch on idle)` : chargement
  différé du décor.
- Accessibilité clavier du drag kanban (`keydown` sur cartes) — à rendre
  découvrable (axe 67).

### 3.7 Notes expertes (grille 0-5, heuristique)
| Dimension | Note | Justification courte |
|---|---|---|
| Identité visuelle | 4/5 | triade cohérente, mémorable |
| Lisibilité typographique | 2/5 | 71 % de texte < 12 px |
| Contraste & couleur | 2,5/5 | bons ratios sur sombre, fonds semi-transparents ingérables |
| Layout & hiérarchie | 2,5/5 | spectacle avant tâche, CTA concurrents |
| Responsive | 3/5 | mécanique beside sophistiquée mais matrice fragile |
| Ergonomie tactile | 1,5/5 | cibles 18-27 px, gestes en conflit |
| Accessibilité | 2,5/5 | efforts ARIA réels, mais couleur seule + focus gaps |
| Charge cognitive | 2/5 | 4 profils × 3 plans + auth + 3D avant la 1ʳᵉ tâche |
| Performance perçue | 2,5/5 | defer + perfTier, mais backdrop-filter ×36, 4 polices |
| Cohérence système | 2/5 | duplication massive, 314 `!important` |

---

## 4. Les 100 axes d'amélioration

Priorités : **P0** = bloque l'usage ou viole WCAG AA · **P1** = dégrade
fortement l'expérience mobile/responsive · **P2** = consolidation & polish.

### A. Typographie & lisibilité visuelle (1-10)
1. **Plancher typographique** : aucun texte informatif < 12 px (0,75 rem),
   corps de tâche ≥ 14 px (0,875 rem) ; relever `.meta` (10,9 px), `.code-chip`
   (9,6 px), badges (9,3 px), toolbar (9,9 px). **[P0]**
2. **Champs à 16 px minimum sur mobile** (`.field` 13,1 px → 1 rem) pour
   supprimer le zoom auto iOS Safari au focus. **[P0]**
3. **Échelle typographique modulaire unique** en tokens (`--text-xs…--text-display`,
   ratio ≈ 1,25, valeurs `clamp()` fluides) remplaçant les 31 valeurs ad hoc. [P1]
4. **Corriger le fallback Georgia** de la marque préface : définir `--display`
   au `:root` (Orbitron) ou assumer un serif documenté — ne pas laisser le
   hasard du scope décider. **[P0]**
5. **Deux familles maximum** : Inter (texte/données) + Orbitron (display) ;
   Roboto (3 usages age-gate) repliée sur Inter, IBM Plex Mono en police
   système mono ou sous-ensemble auto-hébergé. [P1]
6. **Hiérarchie sémantique des titres** : la marque préface est un `<p id>`
   référencé par `aria-labelledby` — passer en `<h1>` ; les titres de tâches en
   `<h3>` dans une liste après un `<h2>` de panneau créent des sauts de plan :
   un seul `<h1>` par vue, tâches en `<p>`/`<li>` titré par leur panneau. [P1]
7. **Longueur de ligne & interligne** : 45-75 ch pour blurb/plans/modules,
   `line-height` 1,5 (texte) / 1,15-1,2 (titres) tokens ; plafonner le
   `letter-spacing: 0.2em` de l'acronyme. [P2]
8. **Fin de la troncature systématique** : `.text-truncate` sur titres, dates,
   noms (liste, peek mobile, versus) fait perdre l'information de travail —
   retour à la ligne sur 2 lignes max + `title`/expansion au clic ; ellipse
   seulement en vue tableau dense, avec alternative focusable. [P1]
9. **Graisses réelles uniquement** (400/500/600/700 chargées) : supprimer les
   `font-weight: 650/750` synthétisés, cohérence de rendu cross-plateforme. [P2]
10. **Dates & chiffres** : dates relatives localisées (« aujourd'hui »,
    « demain », « en retard de 2 j ») plutôt que `due_date` brute ; appliquer
    `font-variant-numeric: tabular-nums` (déjà sur `.stat`) aux échéances et
    aux minutes PillzTask. [P1]

### B. Couleur, contraste, daltonisme (11-20)
11. **Fonds de texte opaques** : le dégradé « beside » à 28 % au centre sur
    scène animée rend le contraste non calculable — imposer un fond ≥ 88 %
    d'opacité (ou scrim) derrière tout texte. **[P0]**
12. **Interdire `fog-4` en texte** (3,65:1) : réservé au décoratif ; `fog-3`
    planché comme texte secondaire minimum, jamais sur fond clair (3,1:1). [P0]
13. **Ne jamais coder l'état par la couleur seule** (1.4.1) : overdue/done/
    priorité = icône + libellé + motif (bordure épaisse + texte + sigle),
    pas seulement une bordure gauche colorée. **[P0]**
14. **Distances de teinte daltonisme-sûres** : danger (rouge) vs ok (vert) sont
    confondus en deutéranopie (~8 % des hommes) ; migrer les badges
    BASSE/MOY/HAUTE vers une palette testée (type Okabe-Ito) + libellés. [P0]
15. **Séparer sémantique et marque** : le gold sert à la fois de CTA, d'alerte
    « MOYENNE », de statut actif et de prix — créer des tokens sémantiques
    distincts (info/warn/error/success non réutilisés comme accents). [P1]
16. **Règle d'usage des teintes** codifiée type 60-30-10 : le gold ≤ 10 % de
    surface (CTA/actif), baltic-2 jamais en texte sur sombre (3,95:1),
    gold jamais en texte sur clair (2,1:1). [P1]
17. **Désencombrer glow/shadow du texte** : `text-shadow` sur la marque,
    `box-shadow` or sur panneaux/plans actifs à chaque survol — réserver
    l'élévation aux états interactifs, garder le texte au repos plat. [P2]
18. **Opacité des panneaux relevée** (72 % → 88-92 % en zone de texte) :
    le mesh 48 px, les 3 couches d'étoiles et le grain restent visibles en
    périphérie, pas sous les paragraphes. [P1]
19. **Campagne de simulation daltonisme** (protan/deut/tritan) sur les 8 états
    de tâche (statut × priorité) intégrée à la revue visuelle. [P1]
20. **Support `prefers-contrast` / `forced-colors`** : fonds dégradés et
    translucides disparaissent en contraste forcé Windows — bordures et fonds
    opaques de secours. [P2]

### C. Layout, grille, espacement (21-30)
21. **Espacement 4 pt en tokens** (`--space-1…6`) : remplacer la soupe ad hoc
    (0,12 / 0,18 / 0,22 / 0,28 / 0,35 rem…) et les `!important` Bootstrap. [P1]
22. **Mode confort par défaut** : densités actuelles (gap 0,28 rem, padding
    carte 0,18 rem) rejetées en option « compact » ; ligne de tâche ≥ 44 px
    de haut par défaut. **[P0]** (lié à 41)
23. **Hiérarchie de la préface** : le bloc StarConquest (250×550 px vertical)
    repousse auth + plans sous la ligne de flottaison mobile — le réduire,
    le passer après le contenu ou le masquer < lg ; la valeur (créer une
    tâche) doit être au-dessus du pli. [P1]
24. **Cartes plans alignées** : prix, note, highlights, CTA sur lignes fixes
    (CTA épinglé en bas, comme déjà `flex:1` sur la liste — généraliser avec
    des hauteurs de lignes features harmonisées entre profils). [P2]
25. **Équilibre auth/plans** : sur mobile, empiler auth puis plans impose un
    long scroll avant de comparer ; envisager des onglets « Compte | Plans »
    ou un sommaire fixe. [P1]
26. **Trois rangées de filtres simultanées** (vue + statut + priorité) dans
    `task-board` qui wrappent sans logique à 360 px : regrouper en barre de
    filtres à un niveau (segmented controls labellisés), priorité en menu. [P1]
27. **Kanban : 1 colonne sur téléphone** au lieu de 3 colonnes forcées
    (~110 px/colonne illisibles) : accordéon ou scroll-snap horizontal ;
    3 colonnes dès tablette paysage. **[P0]** (responsive)
28. **Tableau → cartes sous 768 px** : la table 6 colonnes génère du scroll
    horizontal ; transformer en liste de cartes (titre + statut + actions),
    la table restant une vue ≥ md. [P1]
29. **Safe areas systématiques** (`env(safe-area-inset-*)`, notch, indicateur
    d'accueil) sur tous les conteneurs fixes bas (dock, préface beside,
    offcanvas) — aujourd'hui ponctuel sur les slots. [P1]
30. **Supprimer les gouttières magiques 10vw/10vh** (styles.css:892-902) qui
    gaspillent l'espace et créent des sauts au resize : conteneur fluide
    `min(70rem, 100% - 2×gouttière-token)`. [P1]

### D. Responsive & breakpoints (31-40)
31. **Jeu canonique de breakpoints** (0/576/768/992/1200/1400) + **container
    queries** par panneau/composant au lieu du viewport global : un panneau
    latéral de 23 rem n'a pas besoin des règles d'un écran 360 px. [P1]
32. **Justifier ou supprimer les seuils exotiques** (340/360/640/700/720/860h/
    900/1599/1600/1823) en les nommant comme tokens `--bp-*` documentés par
    appareil cible réel. [P2]
33. **Matrice de test appareils contractualisée** : 320/360/390, 768 portrait,
    1024, 1280×720, 1440, 1920, ratios 4:3/16:9/21:9, split-screen, pliable —
    captures de non-régression sur la préface et le kanban. [P1]
34. **Hauteur comme contrainte de premier rang** : les règles `max-height`
    (700/820/860 px) masquent des fonctions (minutes PillzTask) au lieu de les
    replier ; tout repli doit conserver un accès équivalent (bouton « voir »). [P1]
35. **Clavier virtuel mobile** : avec `100dvh` + `overflow:hidden`, l'ouverture
    du clavier doit garder le champ focussé et le CTA visibles (tester sur
    iOS Safari et Chrome Android les deux formulaires préface/tâche). **[P0]**
36. **Repli « beside » repensé en bottom-sheet** : sous 1200 px, deux cartes
    scrollables concurrentes + jeton central = conflits de scroll ; une sheet
    pleine largeur (85dvh, scroll unique) par panneau, fermable au geste. [P1]
37. **Reflow 320 px & zoom 200-400 %** (WCAG 1.4.4/1.4.10) : le modèle
    `body{overflow:hidden}` + shells fixes casse le reflow — prévoir un mode
    « page scrollable empilée » déclenché par zoom/texte système agrandi. **[P0]**
38. **Hystérésis au resize** : les paliers d'inclinaison (12°/14°/6°) et de
    couloir (280→200 px) provoquent des sauts de layout au redimensionnement
    continu (fenêtre flottante) — transitions douces conditionnées à
    `prefers-reduced-motion`, ou paliers réduits. [P2]
39. **Parité dock mobile / navigation desktop** : le dock (5 actions, texte
    8 px) doit porter les mêmes cibles et libellés que la nav desktop ; la
    hauteur du dock tient compte de la safe-area et du clavier. [P1]
40. **Vue imprimable** : liste de tâches sans WebGL/fonds sombres (encre,
    lisibilité papier), URL partagée d'une liste filtrée. [P2]

### E. Tactile & loi de Fitts (41-50)
41. **Cibles ≥ 44 × 44 px** partout (min-height tokens) : toolbar tâches
    (≈19 px), minutes PillzTask (≈18 px), dock, chips fermables. **[P0]**
42. **Espacement entre cibles ≥ 8 px** (WCAG 2.5.8) : les triplets 👁/✎/✕ à 4 px
    d'écart se touchent par erreur — regrouper en 44 px unitaires ou menu. [P0]
43. **Actions primaires au pouce** : « Créer / Valider » ancrés en bas d'écran
    sur mobile (barre d'action sticky), jamais uniquement en haut d'un
    panneau défilant. [P1]
44. **Drag kanban sur poignée dédiée** (pas toute la carte) : libère le scroll
    vertical, seuil d'intention ~8 px, retour visuel du fantôme conservé ;
    alternative boutons « Déplacer vers… » toujours présente. **[P0]**
45. **Rail PillzTask utilisable** : zone tactile 44 px sur le knob (14 px),
    boutons précédent/suivant, flèches clavier natives du rôle `slider`
    (`tabindex`, `aria-valuetext` « minute 3 sur 6 »). [P1]
46. **Jamais de geste invisible seul** : les gestes canvas/joysticks ont
    toujours un équivalent bouton libellé (découvrabilité, Norman : signifiants). [P1]
47. **Interdire le hover-only** : tout état révélé au survol (lift des cartes,
    scale des chips) doit avoir son équivalent `:focus-visible`/`:active`
    tactile — le tactile n'a pas de survol. [P1]
48. **Destructif protégé** : suppression tâche directe au ✕ sans confirmation
    ni undo = erreur de Fitts garantie — undo toast 5-10 s, suppression loin
    des actions fréquentes, confirmation sur actions groupées. **[P0]**
49. **Clavier mobile aidé** : `inputmode`, `enterkeyhint`, `autocomplete`
    (déjà bon sur la préface) étendus au formulaire de tâche ; champs 16 px. [P1]
50. **Feedback press < 100 ms** : états `:active` immédiats ; réserver les
    transitions 0,5-1,15 s au spectacle d'entrée, jamais aux actions répétées. [P1]

### F. Navigation & architecture de l'information (51-60)
51. **Raccourcir le tunnel d'entrée** : jeton d'appel → préface (auth + plans)
    → O.V.N.I. → tâche : offrir un accès démo « voir des tâches » sans compte
    dès la préface, le skip actuel étant un CTA or concurrent des autres. [P1]
52. **Un seul CTA primaire par vue** : skip, submit auth, CTA plan actif et
    « Enter my space » sont tous or simultanément — hiérarchie : 1 or,
    le reste en outline/ghost. **[P0]** (hiérarchie visuelle)
53. **Offres comparables** : 4 profils × 3 plans jamais visibles ensemble
    (select natif) = comparaison impossible (Hick) ; stepper par cartes
    profil ou tableau comparatif des fonctions. [P1]
54. **Prix fictifs clarifiés** : les 12 plans affichent « Free / always ·
    no card » — différencier par limites/fonctions, pas par un faux prix
    répété ; le badge « Recommended » qui migre selon le profil doit être
    justifié ou retiré. [P2]
55. **Langage utilisateur, pas Merise** : `LIB_TITLE/COD_STATUS/DAT_DUE`,
    codes `A_FAIRE/TERMINE` exposés dans les `<select>` — libellés humains
    (« Titre », « À faire », « Terminée »), codes réservés à l'API. [P1]
56. **Une langue d'UI complète** (FR **ou** EN, avec bascule) : `lang="en"`
    contredit les statuts FR ; aligner `<html lang>`, formats de date/heure
    et tous les libellés, y compris « Sauver/Tous/Titre » de task-virtual. [P1]
57. **État vide qui enseigne** : « No tasks yet » en texte 10 px → illustration
    sobre + CTA + tâche d'exemple pré-remplie en démo + raccourci clavier. [P1]
58. **Filtres visibles & réinitialisables** : compteurs par filtre, nombre de
    résultats, bouton « Réinitialiser », persistance en URL (bouton retour). [P2]
59. **Contexte des panneaux superposés toujours lisible** : titre + fermer +
    retour au geste simple (balayage bas, Escape, ✕ 44 px) depuis tout
    drawer/offcanvas/préface ; séquence de retour unique documentée. [P1]
60. **Aligner promesse et formulaire** : les plans vendent rappels/récurrences
    absents du formulaire de création (pas même de champ description visible)
    — soit le formulaire les expose, soit l'offre se tait. [P1]

### G. Accessibilité WCAG 2.2 (61-70)
61. **Focus visible global** : anneau 2-3 px (`:focus-visible`) sur tous les
    interactifs — aujourd'hui ponctuel (cartes, champs) ; nav, dock, plans,
    badges-boutons en manquent (2.4.7). **[P0]**
62. **Gestion du focus des modales** : préface `role=dialog` + `inert`
    transitoire sont un bon début — vérifier piège de focus, premier focus,
    retour du focus au déclencheur, Escape, sur les 3 systèmes (préface,
    drawer, offcanvas) de façon harmonisée. [P0]
63. **Ordre de lecture ≠ ordre visuel 3D** : le DOM (gate, préface, O.V.N.I.,
    canvas, route) ne suit pas la géographie gauche/droite des panneaux
    inclinés — séquence clavier/lecteur d'écran logique, landmarks uniques,
    retirer `role="application"` du mobile (il piège les modes de navigation
    des lecteurs d'écran). [P1]
64. **Icônes SVG, pas emoji** : 👁/✎/✕ ont des rendus et des vocalisations
    plateforme-dépendants ; icônes trait (eye/pencil/trash) en SVG
    `aria-hidden` + libellé accessible « Voir/Modifier/Supprimer ». [P1]
65. **Sémantique des choix** : plans en `radiogroup`/`radio` (`aria-checked`)
    plutôt que boutons `aria-pressed` ; vues liste/table/kanban en onglets ou
    segmented radiogroup ; `slider` minutes avec `aria-valuetext`. [P1]
66. **Annonces de statut complètes** (4.1.3) : chargement = `aria-busy` +
    squelettes muets, résultats de filtre comptés en `aria-live`, toast
    pausable au survol/focus, retour de drag déjà servi par `live()` à
    généraliser. [P1]
67. **Clavier intégral & découvrable** : aide visible des raccourcis kanban
    (flèches + Entrée), skip-link global (pas seulement mobile), aucun piège
    de tabulation dans canvas/joysticks, ordre de tabulation = ordre visuel. [P1]
68. **Reduced-motion généralisé et réglable** : les 11 blocs CSS actuels ne
    couvrent ni le WebGL ni `gridDrift`/floatY/pulse continus — coupure unique
    (media query **et** toggle utilisateur persistant) appliquée aussi au JS
    d'animation. [P1]
69. **Contraste forcé / préférences système** : tester `forced-colors`,
    `prefers-contrast: more` — les fonds translucides et dégradés doivent
    retomber sur des fonds opaques bordés. [P2]
70. **Mode fort zoom / grand texte** : à 200 % et au-delà, bascule automatique
    en disposition empilée scrollable (axe 37) plutôt que coquille fixe
    tronquée ; les cibles restent ≥ 24 px après zoom. **[P0]**

### H. Motion, 3D spatial & charge cognitive (71-80)
71. **Séquencer la préface** : auth + profil + 3 plans + 4 modules + scène 3D
    simultanés = surcharge extrinsèque (Sweller) ; progression en 2 temps
    (compte → plan) avec indicateur d'étapes. [P1]
72. **Désactiver les « détails séduisants » avant la valeur** (Mayer) :
    StarConquest décoratif repousse la première tâche créée — placer le
    spectacle après la première action ou en faire une démo interactive de
    tâches au centre du hero. [P1]
73. **Inclinaison du texte au repos ramenée à 0-3°** : 12-14° permanents
    dégradent la lecture (perspective, chasse largeur utile, fatigue) —
    incliner les entrées/sorties, pas le contenu lu ; option « vue plane ». [P1]
74. **Durées de transition proportionnelles à la fréquence** : 0,98-1,15 s
    tolérables une fois (spectacle d'entrée), irritantes à chaque navigation
    répétée (Nielsen : feedback < 0,1 s clic, < 1 s réponse) — navigation
    courante 180-250 ms. [P1]
75. **Gestuelle du décor légendée** : « glisser pour explorer » + boutons
    explicites équivalents dans l'arène ; le geste sur le fond ne doit jamais
    être la seule voie (voir 46). [P2]
76. **Mouvement décoratif continu sous contrôle** : drift de grille, avatar
    flottant, pulse or, shimmer boutons — pause hors-écran/onglet caché,
    extinction en `perfTier low` et en concentration. [P2]
77. **Échelle de couches nommée** : remplacer les z-index magiques
    (0/5/40/70/80/10009/30000/40000) par des tokens documentés
    (canvas < backdrop < shells < drawer < preface < gate) et une hiérarchie
    d'ombres/fonds congruente (premier plan = tâche en cours). [P1]
78. **Gestalt par le fond** : plans/modules/cartes partagent bordure+surface
    identiques, seul un liseré 1 px distingue featured de active —
    différencier par fond, badge et ordre de lecture testé (pattern F/Z). [P2]
79. **Mode concentration** : masquer étoiles/grain/mesh derrière les zones de
    texte (figures/fond), limiteurs mesurés plutôt qu'opacité au jugé. [P2]
80. **Sécurité vestibulaire** : vols `translate3d(-1250px)` et rotations
    transitoires 22° — jamais automatiques, toujours coupables par
    reduced-motion (CSS **et** WebGL), amplitudes plafonnées. [P1]

### I. Feedback, états & micro-interactions (81-90)
81. **Squelettes de chargement** alignés sur le layout final (zéro CLS)
    au lieu du seul texte « Loading tasks… » ; `aria-busy` sur le conteneur. [P1]
82. **Erreurs de champ actionnables** : erreurs inline sous le champ fautif
    (`aria-describedby`), résumé focussé à l'envoi en échec ; le bouton
    `disabled` mous reste focussable/expliqué plutôt que muet. **[P0]**
83. **Annulation plutôt que confirmation** : undo toast sur suppression et
    déplacement groupé ; confirmation réservée aux actions irréversibles
    (purge, sortie sans retour). [P1]
84. **Récompense sobre** : tâche terminée = coche animée une fois (coupée en
    reduced-motion), progression du jour lisible ; la gamification M4T3R ne
    doit pas concurrencer la lisibilité du fait accompli. [P2]
85. **Microcopie CTA verbe + bénéfice** : « Choisir Plus — gratuit » plutôt
    que « Move to Plus » ; le CTA plan actuel (« Create my space ») est le
    bon modèle à généraliser. [P2]
86. **Survol réservé au cliquable** : `transform` au survol sur panneaux,
    stats et chips non cliquables crée de fausses affordances et fait bouger
    la cible (Fitts) — lift uniquement sur éléments d'action. [P2]
87. **Mode sélection explicite** : checkbox minuscules cachées dans les
    cartes = mode invisible ; bascule « Sélectionner » visible, barre
    d'actions groupées sticky en bas (pouce) sur mobile. [P1]
88. **Persistance des brouillons** : le plan choisi est sauvé (localStorage)
    — étendre au brouillon de tâche en cours et aux filtres actifs, avec
    restauration à la réouverture du panneau. [P2]
89. **Échéances relatives partout** (voir 10) avec fuseau affiché (« Paris »)
    cohérent entre préface, liste et kanban ; jamais de date ISO brute. [P1]
90. **Retirer les identifiants démo du produit** : l'e-mail/mot de passe démo
    sont affichés en clair dans la préface et pré-remplis dans le code —
    remplacer par un bouton explicite « Entrer en démo », perception de
    sécurité et propreté du geste (le compte réel ne doit pas ressembler à
    un compte jouet). [P1]

### J. Performance perçue & design system (91-100)
91. **Source unique du CSS « beside »** : fusionner les deux copies de
    todolist-preface.css (~160 lignes dupliquées et déjà divergentes) en un
    seul bloc consommant `--ty-beside-*`, supprimer les `!important` locaux. [P1]
92. **Zéro `!important` visé** : travailler spécificité/composition de
    composants plutôt que cascade forcée (314 occurrences actuelles) ;
    bannir `:host-context`/`::ng-deep` de drawer au profit d'API de composant. [P2]
93. **Livraison des polices** : supprimer le `@import` bloquant d'IBM Plex
    Mono, auto-héberger les sous-ensembles utilisés, ne charger Orbitron que
    là où elle s'affiche, `font-display: swap` maîtrisé (pas de FOIT sur la
    marque). [P1]
94. **Coût GPU maîtrisé** : `backdrop-filter` ×36 et voiles animés —
    fallback opaque en `perfTier low`, pause du rendu WebGL onglet caché,
    couplage classe CSS `tier` ↔ `perf-profile.ts` (aujourd'hui JS seul). [P1]
95. **Placeholder décoratif intégré au système** : l'aspect-ratio inline
    (250/550) de StarConquest en dur dans le HTML → token du composant ;
    prioriser le LCP texte/CTA sur le prefetch idle du décor. [P2]
96. **Catalogue de tokens documenté** (couleur, typo, espace, rayon, motion,
    z-index, usage/donts) confronté aux maquettes `docs/maquettes/` desktop/
    mobile : l'écart maquette→code devient un artefact de revue, pas un avis. [P1]
97. **Primitives partagées** : un seul `<bouton-icône>`, un seul badge de
    priorité/statut, un seul segmented control — aujourd'hui réimplémentés
    dans styles/task-board/task-virtual/mobile — avec tests visuels de
    non-régression par composant. [P1]
98. **Réglages d'ergonomie persistés** : densité, inclinaison plane, décor
    on/off, mouvements réduits, contraste — panneau « Affichage » visible,
    profils seniors/pro/longues sessions explicitement visés. [P2]
99. **Instrumentation UX** : entonnoir préface (abandons auth/plans),
    temps de création de tâche, taux d'erreur drag/filtres, distribution
    viewport/appareils des erreurs de layout (RUM) — arbitrer les refontes
    sur données, pas sur goût. [P1]
100. **Validation empirique (protocole)** : ≥ 12 participants par profil
    (perso/doctorant/équipe), tâches benchmarkées (créer, filtrer, déplacer
    en kanban, clore en retard), mesures temps/erreurs + SUS + NASA-TLX,
    audit WCAG RGAA outillé, seuils de succès pré-enregistrés — transformer
    cette inspection experte en résultats réplicables. **[P0]** (méthode)

---

## 5. Feuille de route proposée

| Horizon | Axes | Cible mesurable |
|---|---|---|
| **Sprint 0 — déblocage (P0)** | 1, 2, 4, 11, 12, 13, 14, 22, 27, 35, 37, 41, 42, 44, 48, 52, 61, 62, 70, 82, 100 (protocole) | 0 texte < 12 px ; champs 16 px ; cibles ≥ 44 px ; contraste AA sur fonds déterminés ; kanban 1 col. mobile |
| **Sprint 1 — responsive & tactile** | 21, 23, 25-29, 31, 33, 34, 36, 39, 43, 45-47, 49, 50, 53, 55-57, 59, 60 | matrice appareils validée, clavier mobile OK, zéro scroll horizontal |
| **Sprint 2 — système & cognition** | 3, 5-10, 15-20, 63-69, 71-80, 81, 83-85, 87-89, 91, 93, 94, 96, 97, 99 | CSS dédupliqué, `!important` → 0, 1 CTA primaire/vue, polices ≤ 2 familles |
| **Continu** | 24, 32, 38, 40, 54, 58, 86, 88, 90, 92, 95, 98 | polish, catalogue vivant, réglages utilisateur |

## 6. Références (sélection)

- Fitts, P. M. (1954). *The information capacity of the human motor system.*
- Hick, W. E. (1952). *On the rate of gain of information.*
- Miller, G. A. (1956). *The magical number seven, plus or minus two.*
- Sweller, J. (1988). *Cognitive load during problem solving.*
- Norman, D. (2013). *The Design of Everyday Things* (éd. révisée).
- Nielsen, J. (1994). *Usability Engineering* (10 heuristiques) ; NN/g sur la
  taille des cibles tactiles (44 px) et les menus mobiles.
- W3C (2023). *Web Content Accessibility Guidelines 2.2.*
- ISO 9241-210:2019. *Ergonomie de l'interaction homme-système — conception centrée sur l'utilisateur.*
- Dyson, M. C. (2004). *How will we read screens in the future?* (lisibilité écran)
- Parhi, P., Karlson, A., Bederson, B. (2006). *Target size study for one-handed
  thumb use on small touchscreen devices.* (cibles pouce)
- Mayer, R. E. (2001). *Multimedia Learning* (effet des détails séduisants).
- Bowman, D. et al. (2004). *3D User Interfaces* (texte planaire vs navigation 3D).
- Brettel, H., Viénot, F., Mollon, J. (1997). *Computerized simulation of color
  appearance for dichromats.*
- Krug, S. (2014). *Don't Make Me Think, Revisited.*

---

## 7. Statut d'application (implémenté + vérifié visuellement)

> Application des axes P0/P1 + demandes complémentaires, vérifiée par build
> dev et captures Chromium aux 3 largeurs (1920 desktop / 960 tablette
> mi-largeur / 390 mobile) avec métriques rendues (overflowX, tailles cibles,
> persistance localStorage des réglages).

- **Polices — 3 maximum** : Roboto (UI), Orbitron (display), UnifrakturMaguntia
  (Fraktur, marques `.ty-brand` + préface). Inter et IBM Plex Mono retirés
  (mono = pile système). Bug `--display` Georgia corrigé (axe 4).
- **Typographie/tactile (axes 1, 2, 41, 42, 61)** : `.meta` 10,9→12 px min,
  champs 16 px (plus de zoom iOS), `.btn-sm`/ghost/gold/nav à 44 px min,
  focus-visible global 3 px.
- **Couleur/états (11-14)** : panneaux 72→90 % d'opacité, `fog-4` éclairci,
  tâche terminée barrée + overdue en bordure double (plus couleur seule).
- **Responsive (22, 27, 28, 34)** : toolbar/cartes tâches relevées,
  kanban 1 colonne < 768 px, tableau→cartes < 768 px, minutes PillzTask
  jamais masquées (rail seul masqué en courte hauteur).
- **Ergonomie vocale (55, 56, 64)** : libellés Merise remplacés par des
  libellés humains EN (`Title/Status/Priority/Due date`), icônes SVG
  œil/crayon/croix (fin des emoji), titres tronqués rendus sur 2 lignes.
- **Accueil (23, 72, 90)** : StarConquest retiré de la préface (travail
  concurrent intégré), compte démo en bouton explicite, champs vidés.
- **HUD slot retiré de l'accueil** : `.stairs-canvas__slot-hud`
  (« SLEEP · h00b0 · todo · claim 0/240 ») en `display:none` hors vue
  centre ; visible uniquement en dashboard spatial.
- **Drag & drop + inclinateur « orbit » sur tous les panneaux** :
  - `app-bg-shell` (desktop + tablette + mobile) : drag chrome existant
    étendu à la vue grille (translate persisté) + bouton tilt dédié.
  - Directive partagée `appDragTilt` (`core/directives/`) appliquée à :
    préface ToDoList, tiroir O.V.N.I., offcanvas tâches, drawer, pages
    login/register. Cartes kanban : drag existant + poignée ⠿.
  - **Vrai angle de réglage** : yaw −85°…+85° (presque à plat, de chant),
    pitch −60°…+60°, snap à 0°, readout d'angle dans le titre du bouton
    (« Tilt 85° / 10° »), flèches clavier, double-clic = reset,
    persistance localStorage par panneau.
- **Résidus connus** : cellules taxonomy fil-mini de l'O.V.N.I. toujours
  denses (16 px, grille métier), textes démo encore présents sur
  login/register, budgets bundle prod préexistants dépassés
  (1,97 Mo > 1,50 Mo — échec build prod hors axes visuels).
