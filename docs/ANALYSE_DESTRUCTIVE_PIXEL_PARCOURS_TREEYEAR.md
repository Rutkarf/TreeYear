# Analyse destructive PhD — TreeYear ToDoList : pixel par pixel, fonctionnalité par fonctionnalité

> **Objet** : contre-analyse destructrice du prototype actuel (branche
> `cursor/treeyear-corner-controls-bg-fusion`, captures du 12/12/2026).
> Là où `ANALYSE_DESIGN_PHD_TREEYEAR_TODOLIST.md` propose 100 axes
> d'amélioration, ce document cherche ce qui **tue** : chaque constat est
> sourcé (capture, mesure calculée, ligne de code, build) et classé.
> Tout ce qui n'était pas cité dans l'analyse précédente est signalé ⚠.
>
> **Verdict d'ensemble : le prototype n'est pas livrable en l'état.**
> Le build de production échoue, le premier écran est un faux appel
> téléphonique qui bannit l'IP des personnes qui refusent, et l'utilisateur
> doit franchir sept écrans d'obstacles avant de pouvoir écrire une tâche —
> la fonction pour laquelle le produit existe.

## Échelle de sévérité

| Tag | Sens |
|---|---|
| ☠ **MORTEL** | Bloque la livraison, le parcours, ou expose à un risque légal/confiance |
| 💥 **MAJEUR** | Détruit la compréhension ou l'usage pour une classe entière d'utilisateurs |
| 🔸 **MINEUR** | Fait visiblement amateur, érode la confiance pixel après pixel |

## Méthode (preuves, pas opinions)

- Captures Chromium réel, viewports **1920×1080**, **1024×768**, **390×844** (avant/après corrections récentes).
- Drags simulés CDP sur les poignées (mesures `getBoundingClientRect` réelles).
- Contrastes WCAG **calculés** (luminance relative) sur les paires de couleurs réelles.
- Build production réel : `npx ng build` (échec budgets capturé).
- Lecture du code : routes, `age-gate.service.ts`, `age-call-gate.ts`, templates et CSS des panneaux.

---

## 0. Le parcours réel mesuré contre la promesse

La promesse produit (README) : *« un gestionnaire de tâches personnel »*.
Le parcours réel avant la **première tâche** :

1. Faux appel téléphonique entrant `@R4V3army` — cliquer **Answer** (le bouton vert), ensuite attendre une séquence animée (press → dive zoom → traveling → flight) orchestrée par une machine à états (`age-call-gate.ts:357-419`).
2. Trois panneaux inclinés simultanés à l'écran : carrousel O.V.N.I. (gauche), jeton (centre), préface ToDoList (droite).
3. Pour débloquer le carrousel O.V.N.I. : comprendre et remplir **trois chaînes** (Taxonomy, ROI LIF motif, Brain atlas), jargon scientifique, cellule par cellule, puis **Confirm** sur chacune.
4. Authentification ou plan dans la préface (alors que « Continue to O.V.N.I. » débloque sans session).
5. « Enter the laboratory » — seulement alors le shell / les tâches.
6. À chaque **rechargement de page**, retour à l'étape 1 (voir FX-01).

**UX-01 ☠ — La valeur est derrière sept portes.** Un utilisateur qui veut
juste « ajouter une tâche » rencontre d'abord un appel, puis un sélecteur
d'organismes de laboratoire. Aucun de ces écrans ne répond à sa question.
Chaque porte est une sortie silencieuse. *Antidote minimal : tâche d'abord,
spectacle ensuite (lien « voir la scène »).*

**UX-02 ☠ — Trois dialogues concurrents.** À l'écran initial cohabitent
l'appel (`role="dialog" aria-modal="true"`, `age-call-gate.html:9-11`), la
préface (`role` dialog/modal en mode non-beside) et le tiroir O.V.N.I.
(`role="dialog" aria-modal="true"`). Trois `aria-modal` simultanés est une
contradiction ARIA : le lecteur d'écran annonce trois modales, le focus n'a
nulle part où aller. ⚠ non cité dans l'analyse précédente.

---

## 1. Destruction pixel par pixel (desktop 1920×1080)

Zones relevées sur capture, de gauche à droite, de haut en bas.

### 1.1 Cadre global

- **PX-01 💥 — Le fond global est incohérent après suppression du rectangle bleu.**
  Les coins de la fenêtre sont **gris clair** (fond perle du body), les panneaux
  sont **noirs quasi opaques**. Résultat : deux univers qui se coupent au pixel
  près le long des bords inclinés des panneaux. L'effet « fusion » voulu pour
  l'appel ne s'applique pas au reste : les panneaux flottent sur un fond clair
  comme des plaques sombres posées dessus. C'est l'inverse d'un background global.
- **PX-02 🔸 — Le HUD texte vertical « PILLZ BOT »** (scène stairs) apparaît en
  micro-texte tourné à 90° sur le bord gauche (visible nettement en mobile,
  §7) : bruit visuel parasite sans fonction lisible.
- **PX-03 🔸 — Les lisières-loquets (edge strips) inclinaison** se voient comme
  une colonne de points dorés au bord extrême de chaque panneau. Sans mode
  d'emploi visible, l'œil les lit comme un artefact de rendu / des pixels morts.
  Une affordance qui ressemble à un bug est pire qu'aucune affordance.

### 1.2 Panneau O.V.N.I. (gauche, bord plaqué x=0)

- **PX-04 💥 — Le bandeau est incliné à 12° yaw / 3° pitch en permanence.**
  Tout le texte du panneau est perspectivé : les lignes de base montent vers la
  droite. Sur le titre « Choose Your O.V.N.I. » c'est un effet ; sur les 8
  libellés de chaînes et les boutons `cancel/OK`, c'est une dégradation mesurée
  de lisibilité (chaque glyphe est déformé différemment selon sa position).
- **PX-05 💥 — Chaînes tronquées au pixel.** Sur la rangée Taxonomy, le champ
  de recherche global affiche `species, kingdom…` coupé ; les libellés de
  cellules (`KINGDOM`, `PHYLUM`…) tiennent en ~55px utiles chacun à 1600px de
  fenêtre (paliers `<1599px` en `flex-wrap`, `organism-select-drawer.css`).
  L'utilisateur lit des mots tronqués avec ellipsis — dans un outil qui demande
  de taper des noms scientifiques exacts.
- **PX-06 💥 — Micro-boutons `cancel` / `OK` de ~7px de texte** (`0.44rem`,
  `organism-select-drawer.css:2057,2660`) et ~18px de haut. En dessous de tout
  seuil tactile (WCAG 2.5.8 : 24px minimum) et de lisibilité (12px recommandé).
  Chaque cellule de chaîne en contient deux : ~30 micro-cibles illisibles par écran.
- **PX-07 🔸 — Les dés `🎲` (SVG 64×56) rendus à ~20px** : les points du dé sont
  indistinguables ; l'icône « aléatoire » ressemble à un débris. La corbeille
  (`fil-reset`) à côté fait de même. Deux icônes centrales du parcours réduites
  à des taches.
- **PX-08 🔸 — Le carrousel 3D est un rectangle noir avec trois objets flottants**
  et deux chevrons blancs géants (~40px). Le rapport signal/bruit visuel est
  catastrophique : 70% de la surface du panneau est du noir vide, les objets
  sélectionnables sont des pastilles de 30px.
- **PX-09 🔸 — « ENTER THE LABORATORY » en capitales grises** sur fond noir :
  le bouton final du parcours a le contraste visuel le plus faible du panneau
  alors qu'il est désactivé tant que les 3 chaînes ne sont pas verrouillées —
  l'utilisateur ne peut pas savoir *pourquoi* il est gris sans lire les
  `title` d'attributs.
- **PX-10 🔸 — La bordure gauche plaquée x=0** : l'ombre du panneau (22px à
  droite) est la seule qui survive ; à gauche l'ombre est rognée par le bord
  fenêtre. Le panneau donne l'impression d'être collé au cadre navigateur,
  pas dans l'espace — contradiction avec le discours « spatial ».

### 1.3 Couloir central (appel @R4V3army + jeton)

- **PX-11 💥 — Le nom d'appelant est illisible.**texte crème `#ede7d9` sur le
  fond global clair fusionné : contraste calculé **1,00:1 sans voile**, ~4,85:1
  au centre du voile à 60% (théorique) — en capture réelle, `@R4V3army` est une
  tache pâle au-dessus de la pastille « Incoming call » (elle-même lisible car
  fond noir propre). La fusion a été achetée avec la lisibilité du seul texte
  qui identifie l'appelant. ⚠ conséquence directe de la correction précédente,
  non anticipée.
- **PX-12 🔸 — Les halos colorés du jeton** (magenta/cyan/vert, `age-call-gate.css`
  radial-gradients) débordent sur les panneaux voisins et se mélangent aux
  objets du carrousel : trois sources de lumière colorée concurrentes dans le
  tiers central de l'écran.
- **PX-13 🔸 — Pastilles Decline/Answer** : lisibles, mais leurs libellés
  « Under 21 » / « 21 or over » sont en texte crème sur fond clair (capture :
  bruns pâles, contraste limite) alors que les boutons verts/rouges, eux,
  tranchent. Le texte qui porte le sens juridique est le moins lisible.

### 1.4 Panneau ToDoList (droite, bord plaqué x=100%)

- **PX-14 💥 — Hero écrasé en 58/42.** En mode beside ≥1200, les colonnes
  hero sont forcées à 58,3333% / 41,6667% (`todolist-preface.css`, palier
  Option A). La marque en Fraktur « ToDoList » (~180px) + l'acronyme
  « TO DO LIST TREE YEAR » en capitales bleues se marchent dessus visuellement :
  trois systèmes de marques (Fraktur + Orbitron + Roboto capitales) sur 40px
  verticaux.
- **PX-15 💥 — Formulaires sombres sur panneau sombre.** Les champs (fond
  `#070b10`, bordure `stroke` à 10% de blanc) sont presque invisibles tant
  qu'on ne les survole pas ; aucun placeholder ; le seul indice de focus est
  un anneau or. En capture, les champs Email/Password sont des rectangles
  noirs anonymes — un utilisateur néophyte ne sait pas où taper.
- **PX-16 🔸 — Les boutons de coin (tilt/drag) flottent en overlay**
  au-dessus du kicker : fonctionnel, mais visuellement ils « couvrent » le
  coin comme deux autocollants. Aucun libellé visible : deux icônes (rotation,
  flèches) dont le sens n'est compréhensible qu'au survol (`title`).
- **PX-17 🔸 — Cartes de plans compressées** : prix « Free » répété 3 fois,
  listes à cocher en 0,68–0,85rem, bouton de la carte active doré, les deux
  autres grisés au point de sembler désactivés alors qu'ils sont cliquables.
  Le `Recommended` doré attire l'œil avant le nom du plan.
- **PX-18 🔸 — Le panneau droit dépasse en bas** : en capture 1080p les modules
  du bas touchent le bord inférieur du stage (corrigé une fois, la fragilité
  demeure : tout ajout de hauteur dans le hero rogne le bas, `overflow:hidden`).

### 1.5 Typographie transverse (mesurée)

| Élément | Taille réelle | Verdict |
|---|---|---|
| `fil-mini` cancel/OK (tablette) | **0,44rem ≈ 7px** | illisible, intrappble |
| libellés chaînes (tablette) | 0,46rem ≈ 7,4px | illisible |
| acronymes panneau (tablette) | 0,5rem ≈ 8px | illisible |
| `.meta` secondaire | 0,75rem = 12px | plancher acceptable, partout utilisé comme texte courant |
| titre Fraktur | clamp 2,4–3,8rem | décoratif, confusions de lettres (longs s, ligatures) |

**PX-19 💥 — 7px de texte fonctionnel.** Pas un avis : `0.44rem` = 7,04px à
16px de racine. C'est en dessous du seuil de reconnaissance des glyphes pour
une partie de la population (presbytie dès 45 ans : le texte courant confortable
est ≥14px). ⚠ l'analyse PhD précédente citait la dette typo en général ;
le 7px fonctionnel des boutons cancel/OK n'y était pas nommé.

---

## 2. Destruction fonctionnalité par fonctionnalité

### FX-01 ☠ — L'age gate : un faux contrôle qui punit et se rejoue
- **Rejoué à chaque chargement.** `AgeGateService` : `passed` est un signal
  mémoire, jamais persisté ; la clé de stockage historique est **purgée au
  boot** (`age-gate.service.ts:25`). Commentaire assumé : « chaque chargement
  rejoue la séance » (`:12-13`). F5 = nouvel appel entrant. Aucun produit
  sérieux ne refait passer son utilisateur par un appel téléphonique à chaque
  visite.
- **« Answer » ne vérifie rien.** Le template ne contient que deux boutons
  (Decline/Answer) ; `answer()` (`age-call-gate.ts:357-419`) joue la séquence
  puis `age.markPassed()` (`:387`) **sans aucune saisie ni contrôle de date de
  naissance**. `isOldEnough()` existe dans le service mais n'est pas dans le
  chemin Answer. Le produit affiche donc une gate « 21 ans et 3 mois »
  (`MIN_AGE_YEARS/MONTHS`) qu'il ne contrôle pas : théâtre juridique.
- **« Decline » (Under 21) bannit l'IP et expulse.** `decline()`
  (`:597-608`) : commentaire « ban IP + kick », POST `/api/access/age-decline`,
  rideau noir synchrone, navigation `about:blank`. Un mineur — ou un adulte
  qui clique la mauvaise pastille — n'obtient pas un message d'explication :
  il obtient un écran noir et une page blanche, avec (selon le backend) une
  IP bannie. **C'est le point le plus destructeur du prototype**, juridiquement
  (traitement d'une IP sur un refus, sans information visible) et humainement
  (Expérience : cliquer « Under 21 » honnêtement = punition immédiate). ⚠ absent
  de l'analyse précédente.
- **Échap = Decline.** `Escape` déclenche `decline()` (`:343-345`) : le réflexe
  d'accessibilité universel (« sortir de la modale ») déclenche le ban. Un
  utilisateur clavier qui tente de fermer l'appel est traité comme un refusant.
- **Espace/Entrée hijackés globalement.** Le `HostListener document:keydown`
  (`:340-351`) intercepte Entrée/Espace **partout dans le document** pendant
  l'appel et répond à l'appel. La barre espace ne scrolle plus, Entrée
  n'active plus le contrôle focalisé : le clavier entier est détourné.
- **Temps mort séquentiel.** Answer enchaîne press (70ms) → dive → arm intro
  → `waitForIntroReady()` → `waitForDiveEnd()` → handoff → `wait(CALL_DISSOLVE_MS)`
  → `waitForFlightEnd()` : l'utilisateur regarde une animation dont il ne
  contrôle ni la durée ni l'interruption, avant même de voir la préface bouger.

### FX-02 ☠ — L'authentification est décorative, les plans sont un théâtre
- **Continue bypass l'auth.** `onPrefaceProceed()` (`app.ts:74-88`) débloque
  l'O.V.N.I. sans session dès que la préface est en mode beside. Le formulaire
  Sign in / Register, les plans Free, le profil sélectionné : rien de tout
  cela conditionne la suite. L'utilisateur remplit un formulaire pour rien —
  ou le clique en croyant s'engager, puis découvre que Continue suffisait.
- **« Every plan is Free »** (`todolist-preface.html`, pied de carte) : trois
  plans (Personal/Plus/Duo) avec prix affichés, notes, features — tous
  gratuits, sélectionnables sans compte. C'est un faux choix commercial qui
  apprend à l'utilisateur que l'interface ment poliment.
- **Compte démo pré-rempli côté client** : `fillDemoAccount()` pose
  `demo@resurgences.local` (`todolist-preface.ts:63-64`). Un bouton public
  qui injecte un compte partagé dans un produit qui parle d'âge légal et de
  token M4T3R : signal de prototype non assumé, et surface d'abus sociale
  (tout visiteur joue avec le même espace démo).
- **Erreurs en texte `.meta` 12px gris** sur fond noir : le message d'erreur
  d'authentification a la hiérarchie visuelle d'une note de bas de page.

### FX-03 💥 — Le carrousel O.V.N.I. exige une thèse avant un clic
- **Sept champs avant « Enter »** : taxonomie (7 rangs), motif ROI LIF,
  brain atlas — chaque chaîne se verrouille par Confirm. Le vocabulaire
  (Kingdom→Species, neurones/synapses/maille, atlas VNC…) suppose l'expertise
  du domaine ; un visiteur ordinaire ne peut ni entrer ni comprendre pourquoi.
- **Les dés cassent le travail sans confirmation** : `randomize*Chain()`
  remplace la saisie de l'utilisateur en un clic, sans undo. Idem corbeille
  (`clear*Chain`) qui vide une chaîne entière.
- **Suggestions en liste fantôme** : les propositions de recherche apparaissent
  en `ul[role=listbox]` superposées, fermées au blur avec délai — survolez et
  elles sautent ; le pointeur qui descend vers la suggestion la perd souvent.
- **Le canvas 3D et le drag du panneau se disputent le même geste** :
  `pointerdown` sur le stage pour le carrousel, glisser de header pour
  déplacer le panneau, molette pour scroller le corps — trois gestes, deux
  zones, un doigt. Sur tactile, la zone utile du canvas est un tiers du panneau.
- **Double-clic sur le canvas** (`onCanvasDblClick`) côtoie le double-clic
  reset des poignées : deux sens opposés du double-clic à quelques pixels
  d'intervalle (carrousel vs panneau).

### FX-04 💥 — Tilt & drag : quatre affordances, zéro mode d'emploi
- **Quatre systèmes concurrents** : drag du header, strips de bord pleine
  hauteur, boutons de coin (tilt + drag), flèches clavier sur poignées
  focusables, double-clic reset. L'utilisateur découvre au hasard.
- **Le drag-move n'est pas borné.** `state.x/y = base + dx/dy` sans clamp
  (`drag-tilt.directive.ts`, mode move) : on peut pousser le panneau
  entièrement hors écran. La seule issue est le double-clic reset sur une
  poignée… elle-même éventuellement hors écran. Panneau perdu = produit perdu
  pour cet utilisateur, sans message. ☠ pour le parcours.
- **L'état persiste invisiblement.** Position + inclinaison sont sauvées en
  `localStorage` (`ty-dragtilt:<id>`) : un utilisateur revient des semaines
  plus tard avec un panneau déplacé/incliné sans savoir pourquoi, sans bouton
  « réinitialiser la vue » visible.
- **L'inclinaison déforme le texte en permanence** (repos 12°/3°) : ce n'est
  pas un réglage, c'est l'état nominal dégradé.

### FX-05 💥 — Les routes sont un décor
- `dashboard`, `desktop`, `mobile`, `login`, `register` sont **publiques**
  (aucun guard), et **toutes les routes tâches/treeYear chargent le même
  `ShellComponent`** (`app.routes.ts:34-79`) : `/tasks/:id`, `/treeyear/arena`,
  `/treeyear/skuad` rendent le même composant ; les paramètres ne servent à
  rien dans le routage déclaré.
- **Wildcard `** → dashboard`** (`:81`) : toute URL fausse, tout lien cassé,
  tout deep-link périmé atterrit silencieusement sur le dashboard. L'utilisateur
  ne peut pas distinguer « lien mort » de « lien raté en cours de route » —
  et le bouton retour du navigateur devient une roulette.

### FX-06 💥 — Le cœur ToDoList est enterré
Après Answer + préface + O.V.N.I. verrouillé, seulement alors le shell.
Les routes tâches sont gardées par `authGuard` alors que le parcours
« Continue » permet d'entrer sans session : **contradiction de parcours** —
l'utilisateur autorisé par le haut de l'entonnoir se fait bloquer par le guard
en bas, ou l'inverse. La fonction première du produit (créer une tâche) est la
dernière chose atteignable.

### FX-07 🔸 — Signaux parasites
- Les états `smoked` (carrousel « navigable mais Enter verrouillé ») créent un
  panneau interactif qui refuse sa seule action finale : impression de panne.
- Le bouton espace/swap-ground de la scène centrale est une pastille sans
  libellé visible dans le DOM premier plan.
- Les sons « codec » (`public/assets/sound/`) existent dans le périmètre ;
  aucun contrôle de volume/mute n'est visible sur l'écran d'accueil.

---

## 3. Destruction du parcours utilisateur (UX killers)

- **UX-03 ☠ — Rechargement = sanction.** F5 rejoue l'appel (FX-01). Tout
  incident réseau, tout crash WebGL, tout partage de lien interne coûte à
  l'utilisateur une nouvelle séance d'appel + dive. C'est le tueur de
  rétention n°1 : il punit la reprise.
- **UX-04 💥 — Scrolls imbriqués en cascade.** Le `body` est en
  `overflow:hidden` (`styles.css:189-202`) ; puis le stage préface scrolle,
  puis le corps O.V.N.I. scrolle, puis les `panel-b` sont en `overflow:hidden`.
  La molette/le doigt atterrissent sur une zone qui ne scrolle pas : sensation
  d'interface **gelée**, alors qu'elle scrolle à 40px à côté. En tablette et
  mobile (§7), le contenu utile est littéralement sous la coupe.
- **UX-05 💥 — Le premier écran pose trois questions à la fois** (« qui
  appelle ? quel plan ? quel organisme ? ») sans hiérarchie : œil attiré par
  les halos du jeton, puis le panneau doré de droite, puis le titre de gauche.
  Aucun parcours visuel unique ; le bouton vert Answer (le vrai départ) est
  en bas au centre, loin du regard initial.
- **UX-06 💥 — Vocabulaire sans passerelle.** Taxonomy / ROI LIF motif /
  Brain atlas / M4T3R / PillzBot / R4V3army skuad : le produit parle sa propre
  mythologie dès la première seconde, sans glossaire ni traduction en bénéfice
  utilisateur (« tes tâches, ton année » est pourtant la promesse).
- **UX-07 🔸 — Langues mélangées à l'écran.** Dans les chaînes, en capture :
  `FAMILLE`, `IDENTIFIANT`, `ORIGINE`, `NEURONES`, `STATUT` (FR) côtoient
  `SUMMARY`, `MAILLE`… et les boutons `cancel`/`OK`, `CONFIRM` (EN). L'interface
  hésite entre deux langues *dans la même rangée* — signal immédiat « pas fini ».
- **UX-08 🔸 — Feedbacks invisibles.** Le chevron tap, le dé qui « toss »,
  le cadenas qui se verrouille : micro-animations de 200ms sur des icônes de
  20px. L'utilisateur qui clique lentement ne voit rien changer et reclique —
  d'où des chaînes réinitialisées par les dés.
- **⚠ UX-09 — Aucune métrique de chute n'est instrumentée.** Aucun événement
  d'analytics repéré dans le périmètre inspecté : même si 90% des visiteurs
  meurent entre Answer et Enter, le produit ne le saura pas. On ne peut pas
  piloter ce qui n'est pas mesuré — le tueur est invisible aux deux sens.

---

## 4. Destruction accessibilité (données calculées)

### Contrastes mesurés (luminance WCAG, paires réelles)

| Paire | Ratio | Statut |
|---|---|---|
| Texte crème appelant `#ede7d9` / fond global clair (sans voile) | **1,00:1** | ☠ FAIL |
| Texte crème / voile 60% théorique | 4,85:1 | AA limite (masque latéral l'annule aux bords) |
| Or `#e3bf55` / panneau `#0c1218` | 10,62:1 | AA |
| Gris `#9c9c97` / panneau `#161616` | 6,56:1 | AA |
| `#8896a3` / `#070b10` | 6,52:1 | AA |
| Vert confirm `#1faa56` / noir | 6,55:1 | AA |
| Bleu `#3b8bd9` / panneau | 5,27:1 | AA |

Le problème n'est donc pas global : les panneaux sombres passent. **Le tueur
est localisé** : tout ce qui vit sur le fond global clair fusionné (nom
d'appelant, libellés Under 21 / 21 or over, micro-texte du HUD stairs).

- **A11Y-01 ☠ — Clavier détourné puis puni.** Espace/Entrée = Answer,
  Échap = Decline/ban (FX-01). Un utilisateur clavier ne peut ni fermer ni
  activer normalement pendant l'appel. À lui seul, ce point invalide
  toute conformité RGAA/WCAG du premier écran.
- **A11Y-02 💥 — Cibles tactiles microscopiques.** `cancel/OK` ~18px de haut,
  texte 7px (PX-06) ; strip d'inclinaison de bord : 0,85rem ≈ 13,6px de large,
  sans libellé visible. WCAG 2.5.8 exige 24px, 2.5.5 (AAA) 44px.
- **A11Y-03 💥 — Texte incliné en permanence.** Le repos à 12°/3° impose une
  lecture en perspective à 100% des utilisateurs, y compris ceux avec
  astigmatisme, dyslexie ou loupe écran (la loupe suit un texte qui penche).
- **A11Y-04 💥 — Trois modales ARIA simultanées** (UX-02) + un panneau
  `aria-hidden` « cover » qui reste **peint** derrière la scène (`z-index:0`,
  `pointer-events:none`) : le lecteur d'écran traverse un DOM dont l'ordre
  visuel (tilt, order visuel ≠ ordre DOM) est déjà différent.
- **A11Y-05 🔸 — Hôte préface en `display: contents`** (`todolist-preface.css:2`)
  avec `pointer-events:auto !important` de secours. Le commentaire de
  `styles.css:938-941` avertit lui-même que Chrome perd les enfants projetés
  avec `display:contents` sur les hôtes de composants — la préface fait
  exactement ce qui est déconseillé deux mille lignes plus loin. Fragilité
  inter-navigateurs assumée dans le code.
- **A11Y-06 🔸 — Statut par la couleur seule** : cadenas verrouillé/déverrouillé
  par icône de 16px, bordures d'état des chaînes par couleur (vert/bleu/or),
  profils de plans par fond doré. Aucun texte d'état visible « verrouillé ».

---

## 5. Destruction technique et livraison

- **PERF-01 ☠ — Le build de production ÉCHOUE.** Mesuré le 12/12/2026 :
  bundle initial **1,98 Mo** pour un budget erreur de 1,50 Mo (+32%) ;
  `organism-select-drawer.css` **39,65 kB** pour 20 kB ; `age-call-gate.css`
  **22,02 kB** pour 20 kB. Seul le build `development` passe (budgets off).
  Un prototype qui ne peut pas produire son artefact de production n'est pas
  « bientôt livrable » : il est bloqué à la porte de la CI.
- **PERF-02 💥 — Quatre fichiers créent des contextes WebGL**
  (`organism-carousel.ts`, `stairs-canvas.component.ts`,
  `age-call-gate.ts`, `particle-background.ts`) et **huit sites**
  `document.createElement('canvas')` dans le code applicatif. Sur mobile
  milieu de gamme, chaque contexte coûte mémoire GPU et temps de compilation
  de shaders ; la perte d'un contexte (limite navigateur ~8-16) se traduit
  par des canvases noirs — sans fallback visible.
- **PERF-03 💥 — Chaîne critique de démarrage** : index charge 3 familles de
  polices (Orbitron 600/700/800, Roboto 400–700, UnifrakturMaguntia —
  `index.html`), puis Three.js (plusieurs chunks lazy mais le shell monte
  `stairs-canvas`), le jeton STL, le `.stl` du logo, des `.gltf` (observés en
  réseau dès la home : `07_arbre_year.gltf/.bin`, `logo.stl`). Le premier
  contenu utile (un titre lisible) attend la fin de cette chaîne.
- **PERF-04 🔸 — Filtres coûteux en permanence** : `backdrop-filter` de la
  scène modale O.V.N.I., `filter: blur()` sur les phases staged/leaving,
  ombres portées 22px/28px sur panneaux inclinés re-rendues à chaque frame du
  drag. Sur GPU intégré, le drag tilt saccade — précisément le geste vendu
  comme l'interaction signature.
- **PERF-05 🔸 — Animations infinies** (`floatY` avatar, `pulseGlow`,
  `gridDrift` 28s, autoRotate du jeton) : batterie et thermique pour un
  décor. `prefers-reduced-motion` est partiellement honoré (yaw/pitch à 0),
  pas les boucles décoratives ni le WebGL.

- **TECH-01 💥 — La règle globale qui a failli tuer le fond** :
  `app-root > :not(16 exceptions)` dans `styles.css` (6 occurrences de la
  liste) impose à tout nouvel enfant direct de `app-root` un cadre
  80vw×80vh non désiré. C'est exactement le bug du « rectangle bleu paysage »
  (particle-background écrasé avant correction). Chaque futur composant racine
  devra penser à s'exclure de la liste — ou hériter d'un cadre parasite.
- **TECH-02 💥 — Escalade de z-index/pointer-events.** `age-call 40000`,
  `preface 30000` (beside) / `10009`, `OVNI 10010`, particle `2`, avec des
  `pointer-events: none !important` contredits par des `auto !important` au
  niveau enfant. Le système de couches ne tient que par exceptions croisées ;
  tout nouvel overlay devra négocier avec cinq couches armées.
- **TECH-03 💥 — Doublon CSS/SCSS divergent.** `age-call-gate.css` (31,2 kB,
  utilisé via `styleUrl`) et `age-call-gate.scss` (27,2 kB, jamais référencé)
  coexistent, y compris le même `z-index:40000`. Le prochain correctif peut
  être appliqué au mauvais fichier et ne rien changer — ou pire, l'inverse
  lors d'un futur branchement SCSS.
- **TECH-04 🔸 — Monolithes.** `stairs-canvas.component.ts` : **2532 lignes** ;
  `styles.css` : 1546 lignes globales ; drawer O.V.N.I. : 2709 lignes de CSS.
  Toute modification fond/screen/tilt traverse ces masses.
- **TECH-05 🔸 — Variables de géométrie partagées mais recopiées** :
  `--ty-beside-corridor/inset` vivent dans `styles.css`, mais les `calc()`
  du couloir sont réécrits dans les deux composants (et leurs media queries).
  Le bug de charnière tordue (ordre rotateY/rotateX) a dû être corrigé à
  5 endroits — la prochaine correction géométrique coûtera le même tribut.
- **TECH-06 🔸 — Erreurs avalées.** `catch { /* stockage indisponible */ }`,
  `.catch(() => undefined)` sur le ban IP, API en échec silencieux observés
  en réseau (les 404 `/api/*` en statique) : le prototype préfère peindre
  plutôt que signaler. En production, un backend mort ressemblera à un
  produit vide, sans message.

---

## 6. Responsive : destruction aux deux autres viewports

### Tablette 1024×768 (capture) — 💥
- Panneau O.V.N.I. ≈ 305px de large pleine hauteur : les chaînes se replient
  en ~7 rangées de micro-cellules ; `cancel/OK` à 7px (PX-19) ; le carrousel
  est écrasé en bas (~90px), ses objets deviennent des pastilles de <20px ;
  la fiche sélection est **coupée par le bord bas** de la fenêtre.
- Préface : la zone des plans est sous la coupe — seul le sélecteur de profil
  affleure en bas de l'écran. Le contenu commercial du panneau est invisible
  sans deviner le scroll interne.
- Le couloir central (~200px) contient le jeton et les deux pastilles d'appel :
  la seule zone lisible de l'écran est celle qui ne sert à rien.

### Téléphone 390×844 (capture) — ☠
- Rangée O.V.N.I. : le bandeau repoussé (padding-top 5,75rem) mange ~90px ;
  la rangée des chaînes est **clippée au milieu d'une ligne** (`KINGDOM` coupé
  à ~300px de haut) — le reste (carrousel, fiche, Enter) est hors vue, derrière
  une zone de scroll invisible.
- Rangée préface : le bouton « Continue to O.V.N.I. » passe en pleine largeur
  dorée (~340px), puis le panneau SIGN IN est coupé au tiers. Les plans sont
  inatteignables visuellement.
- Les strips d'inclinaison deviennent des **colonnes de points dorés au bord
  extrême** de l'écran — indiscernables d'un défaut d'écran.
- Le micro-texte vertical du HUD stairs court le long du bord gauche.
- Sur téléphone, le produit se résume à : un titre, un bouton doré, deux
  pastilles — et tout le reste est coupé. **Le parcours mobile est mort-né.**

---

## 7. Ce que personne n'avait cité (angles morts du prototype)

> Section demandée « résiliente » : tout ce qui n'a pas été mentionné jusqu'ici
> et qui peut tuer le projet visuellement ou en parcours.

- **BLIND-01 ☠ — Légal/confiance du faux appel.** Mimer l'UI d'appel
  téléphonique système (pastilles rouge/verte, « Incoming call ») pour une
  gate d'âge : pattern de phishing visuel. Un utilisateur entraîné à se méfier
  des faux appels système apprendra à se méfier de ce produit. Ajouté au ban IP
  sur Decline (FX-01), le risque n'est pas cosmétique mais réputationnel/légal.
- **BLIND-02 💥 — Aucun texte légal visible** sur l'écran d'accueil : pas de
  mentions, pas de politique de confidentialité, pas d'explication du ban IP
  ni du stockage local (positions/inclinaisons sauvées en localStorage).
  Pour un produit qui manipule âge, IP et jeton monétaire M4T3R : angle mort total.
- **BLIND-03 💥 — SEO et partage inexistants.** SPA sans SSR : titre seul dans
  le HTML initial, contenu entièrement JS. Un lien partagé (réseaux, messages)
  arrive chez le destinataire sans aperçu ni description — et tombe sur le
  faux appel.
- **BLIND-04 💥 — Sans JavaScript ou WebGL en panne : page blanche.** Aucun
  fallback `<noscript>`, aucun message si le contexte WebGL échoue : le jeton,
  le carrousel et la scène sont des canvases. Un navigateur sans WebGL (vieux
  mobiles, navigateurs durcis entreprise) voit des rectangles noirs.
- **BLIND-05 🔸 — Favicon et manifest en 404** observés en statique
  (`/favicon.ico`, endpoints `/api/*` 404 sans proxy) : les détails que le
  premier utilisateur technique remarque et qui signent « prototype jetable ».
- **BLIND-06 🔸 — Impression, copier-coller, sélection de texte** : `user-select`
  coupé sur les poignées, textes inclinés en perspective (copier un libellé de
  chaîne pour le chercher ailleurs est un parcours réel) — jamais pensé.
- **BLIND-07 🔸 — Multi-onglets / multi-fenêtres** : l'état tilt/drag en
  localStorage est partagé entre onglets ; deux fenêtres se battent sur la
  même clé, restauration surprise à la navigation suivante.
- **BLIND-08 🔸 — Heure et fuseau** : TreeYear vend 87 600 blocs de 5 minutes
  et des récompenses datées ; aucun traitement visible des fuseaux, des
  changements d'heure (DST) ou des onglets restés ouverts à minuit dans
  l'écran d'accueil inspecté.
- **BLIND-09 🔸 — Mode sombre système ignoré** : le produit impose son fond
  clair global puis des panneaux noirs, indépendamment de
  `prefers-color-scheme` — l'utilisateur en mode sombre forcé (contraste
  système) subit double peine.
- **BLIND-10 🔸 — Batterie/thermique** : 4 contextes WebGL + boucles
  d'animation infinies sur la page d'accueil, avant toute valeur utile.
  Sur un téléphone bas de gamme, la page d'accueil est une chaufferette.
- **BLIND-11 🔸 — Aucun état vide pensé** : zéro tâche, zéro résultat de
  recherche, premier lancement sans blocs TreeYear — les états vides sont
  les premiers écrans de 90% des utilisateurs, et ce sont eux qui décident
  de rester.
- **BLIND-12 🔸 — Le bouton retour navigateur est un piège** : wildcard →
  dashboard (FX-05), overlays d'appel/panneaux hors routing. Retour = écran
  différent de celui qu'on a quitté, sans explication.

---

## 8. Scénarios mortels (parcours incarnés)

1. **La nouvelle utilisatrice** ouvre le lien sur son téléphone → faux appel,
   elle hésite, appuie Espace pour scroller → l'appel « répond ». Elle ne sait
   pas ce qu'elle a accepté. *(FX-01, A11Y-01, BLIND-01)*
2. **Le mineur honnête** clique « Under 21 » → écran noir, about:blank, IP
   possiblement bannie. Il ne reviendra jamais — et le racontera. *(FX-01 ☠)*
3. **L'utilisateur clavier** presse Échap pour fermer → traité en refusant. *(A11Y-01 ☠)*
4. **Le visiteur pressé** clique Continue sans se connecter, verrouille les
   trois chaînes O.V.N.I., arrive aux tâches… bloqué par `authGuard`. *(FX-02/FX-06)*
5. **Le retraité presbyte** face aux `cancel/OK` de 7px dans les chaînes :
   abandon avant Enter. *(PX-06/PX-19)*
6. **Le rechargement F5** (wifi qui saute) → nouvel appel entrant, dive
   complet rejoué. *(UX-03 ☠)*
7. **Le mobile milieu de gamme** → 4 contextes WebGL, fan-less, frame drops
   pendant les drags signature ; le carrousel répond avec 300ms de retard.
   *(PERF-02/PERF-04)*
8. **Le panneau perdu** : drag fort vers le haut, panneau hors écran,
   seul le reset-and-double-clic (invisible) peut le sauver. *(FX-04 ☠)*

## 9. Verdict et ordre minimal de résurrection

**Ne pas livrer.** Conditions minimales, dans l'ordre :

1. **P0 — Rendre le build de production vert** (budgets : découper le CSS
   des deux monstres et le bundle initial, ou assumer des budgets relevés
   dans `angular.json` en connaissance de cause).
2. **P0 — Supprimer le faux appel comme gate** : remplacer par une
   vérification d'âge sobre (date de naissance, `isOldEnough` existe déjà),
   jamais de ban IP sur refus, jamais d'expulsion `about:blank` ; Échap
   doit fermer, Espace doit scroller.
3. **P0 — Permettre la première tâche sans l'entonnoir** : accès direct
   tâche/login au premier écran ; le spectacle (jeton, O.V.N.I.) devient
   un lien secondaire.
4. **P1 — Borner le drag-move** (clamp viewport) et bouton visible
   « réinitialiser la vue » ; ne plus persister de positions hors écran.
5. **P1 — Plancher de lisibilité** : aucun texte fonctionnel sous 12px,
   cibles ≥24px (44px pour les actions primaires) ; fin des `0.44rem`.
6. **P1 — Un seul dialogue à la fois**, ordre de focus = ordre visuel,
   `display:contents` retiré de la préface.
7. **P2 — Une langue par interface** (FR ou EN, pas les deux dans la même rangée).
8. **P2 — Fallbacks** : `<noscript>`, WebGL indisponible, backend injoignable
   avec message explicite ; métriques d'entonnoir (Answer→Continue→Enter→tâche).

## Annexe — Inventaire des preuves

- Captures : 1920×1080 (avant/après), 1024×768, 390×844 — 12/12/2026.
- Contrastes calculés scriptés (tableau §4).
- Build : `npx ng build` → erreurs budgets citées §5 (1,98 Mo / 39,65 kB / 22,02 kB).
- Code : `age-gate.service.ts:12-41`, `age-call-gate.ts:340-351,357-419,596-608`,
  `app.routes.ts:5-81`, `todolist-preface.css:2`, `styles.css:189-202,938-941`,
  `organism-select-drawer.css:2057,2660` (0.44rem), tailles de fichiers mesurées
  (`stairs-canvas.component.ts` 2532 l., `styles.css` 1546 l.).
- Drags CDP mesurés : boutons de coin fonctionnels, tilt borné ±75°, charnières
  au bord navigateur (left=0 / right=1920 à 1920px de large).
