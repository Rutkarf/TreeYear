# Plan correctif résilient — TreeYear ToDoList

> **Compagnon de** : `ANALYSE_DESTRUCTIVE_PIXEL_PARCOURS_TREEYEAR.md`
> (constats PX/FX/UX/A11Y/PERF/TECH/RESP/BLIND, preuves mesurées) et de
> `ANALYSE_DESIGN_PHD_TREEYEAR_TODOLIST.md` (100 axes constructifs).
> Ce plan convertit **chaque destruction en force** : aucune correction
> n'est seulement un patch, chacune laisse un actif (gate automatique,
> composant réutilisable, invariant visuel) qui empêche la régression.
>
> **Branche** : `cursor/treeyear-plan-resilient-responsive` — 12/12/2026.

---

## 0. Principes directeurs (non négociables)

1. **Responsive all-time** : il n'existe pas de « version desktop » et de
   « version mobile » corrigées séparément. Chaque correction est validée
   sur la **matrice complète** (§8) : 320 / 390 / 768 / 1024 / 1280 / 1440 /
   1920 px de large × 640 / 768 / 844 / 1080 px de haut, zoom 200%,
   portrait et paysage. Un fix qui casse un viewport de la matrice est rejeté.
2. **Résilience par dégradation gracieuse** : jamais d'écran noir, jamais de
   panneau perdu, jamais de contenu clippé sans affordance de scroll,
   jamais de canvas vide sans poster de secours. Tout échec (API, WebGL,
   storage) produit un message ou un repli, pas un trou.
3. **Preuve avant opinion** : chaque item a un gate mesurable (contraste
   calculé ≥ seuil, build vert sous budgets, capture sans clip, drag borné
   mesuré au pixel). « Ça a l'air mieux » n'est pas un critère.
4. **Une correction = une force** : le correctif laisse derrière lui un
   token, un composant, un test ou une règle qui rend la classe d'erreurs
   impossible ou visible immédiatement (CI, lint, snapshot).
5. **La tâche d'abord** : le produit est un gestionnaire de tâches. Tout
   spectacle (appel, jeton, O.V.N.I.) devient secondaire et optionnel.

## 1. Socle de mesure (Phase 0 — avant tout code UI)

| # | Action | Force créée |
|---|---|---|
| G-01 | Captures de référence versionnées des 6 viewports de la matrice sur la home + après Answer + shell tâches (script Chromium headless en CI locale) | Un filet anti-régression visuel : tout clip/chevauchement futur est un diff visible, pas une impression |
| G-02 | Budgets build restaurés en **garde CI** : échec si bundle initial > 1,5 Mo ou CSS composant > 20 kB (valeurs actuelles `angular.json`) | La livraison redevient binaire : verte ou pas livrée (PERF-01) |
| G-03 | Instrumentation d'entonnoir : événements `gate_shown`, `gate_passed`, `gate_declined`, `preface_continue`, `ovni_enter`, `first_task_created`, `task_created` (anonymes, opt-out) | On saura où les utilisateurs meurent (UX-09/BLIND-09) au lieu de deviner |
| G-04 | Audit contrastes automatisé sur les paires texte/fond du thème (script luminance) intégré à la recette | Fini les textes à 1,00:1 découverts en capture (PX-11) |

## 2. Phase 1 — Livraison : rendre le build production vert (PERF-01→05, TECH-03)

- **PERF-01** : découper les deux CSS monolithes au-delà budget
  (`organism-select-drawer.css` 39,65 kB, `age-call-gate.css` 22,02 kB) en
  fichiers par zone (bandeau/chaînes/stage/fiche ; top/avatar/actions),
  charger le CSS du carrousel avec le drawer (lazy) plutôt qu'au bundle initial.
  **Force** : un système de fichiers CSS par feature, réutilisable et testable.
- **PERF-02** : un seul contexte WebGL « scène » à la fois selon l'écran
  visible (jeton éteint quand l'appel est fermé — déjà partiellement fait via
  `pauseTokenRender` ; appliquer Views : carrousel uniquement si le drawer est
  ouvert, énergie `visibilitychange` → pause des 4 renderers).
  **Force** : budget GPU explicite, batterie divisée, fini les canvases noirs surprises.
- **PERF-03** : différer Three.js/stairs/token hors du chemin critique
  (lazy au premier interaction, pas au boot) ; polices en `display=swap`
  déjà là, passer Orbitron aux seuls titres (subset).
  **Force** : premier texte utile < 1,5 s sur mobile milieu de gamme.
- **PERF-04** : remplacer `blur()`/`drop-shadow` permanents des panneaux
  inclinés par des ombres statiques pré-calculées pendant les phases
  animées cheap (transform/opacity uniquement).
  **Force** : le drag signature reste fluide sur GPU intégré.
- **PERF-05** : gate `prefers-reduced-motion` globale : toutes les boucles
  infinies (float, pulse, drift, autoRotate WebGL) coupées, pas seulement yaw/pitch.
  **Force** : conformité motion réelle, pas partielle.
- **TECH-03** : supprimer `age-call-gate.scss` orphelin (27,2 kB mort) ou
  le désigner source unique et générer le CSS — un seul fichier, documenté.
  **Force** : plus de correctif appliqué au mauvais fichier.

## 3. Phase 2 — Remplacer le faux appel-gate par une vérification d'âge réelle (FX-01, BLIND-01/02)

- **FX-01a (Answer sans contrôle)** : formulaire sobre date de naissance +
  bouton, validation par `isOldEnough()` existant (service, déjà écrit).
  Rejet = page d'explication polie (« Ce produit est réservé aux 21 ans et
  plus », retour accueil), **aucun ban IP, aucun `about:blank`, aucun rideau noir**.
- **FX-01b (Decline = ban)** : suppression totale du POST
  `/api/access/age-decline` et de `kickOffSite()` du chemin utilisateur.
  Le backend Access ne conserve que le statut de session, aucune sanction.
- **FX-01c (Échap/Espace détournés)** : suppression du `HostListener`
  document global. Échap ferme la modale (comportement standard), Espace/
  Entrée activent le contrôle focalisé (natif).
- **FX-01d (Rejeu à chaque chargement)** : persistance du passage en
  `localStorage` versionné avec date d'expiration (12 mois) + purge propre ;
  F5 ne rejoue jamais la gate.
- **FX-01e (temps mort)** : séquence d'animation du jeton conservée **en
  décoration post-gate optionnelle**, jamais bloquante : le contenu est
  interactif pendant et après, skippable (clic/Échap = arrivé).
- **FX-01f (visuel d'appel)** : si la marque tient au jeton @R4V3army, il
  devient un bandeau non-modal, non trompeur (pas de pastilles téléphone,
  pas de « Incoming call »), fermable définitivement (préférence persistée).
- **Force créée** : une gate **juridiquement défendable** (contrôle réel,
  aucune sanction, information RGPD affichée) et un premier écran qui ne
  mime plus l'UI système téléphonique (BLIND-01 fermé).

## 4. Phase 3 — La tâche d'abord : parcours direct (UX-01→09, FX-02, FX-05, FX-06)

- **UX-01/FX-06** : la route `/` affiche directement le shell tâches
  (mode invité lecture/écriture locale si non connecté, synchronisation
  après login). Première tâche atteignable en < 60 s sans aucun spectacle.
- **FX-02** : `Continue` ne contourne plus l'auth en silence — deux chemins
  explicites : « Continuer en invité » (assumé, données locales) ou
  « Se connecter ». Les plans ne s'affichent qu'après création de compte,
  avec de vrais prix ou aucun prix (fin du théâtre « tout est Free »).
  Compte démo : retiré du produit, remplacé par un espace de démonstration
  local marqué « démo » (zéro compte partagé en ligne).
- **FX-05** : routes réelles — un composant par371 route métier
  (`/tasks`, `/tasks/:id` détail éditable, `/treeyear`, `/treeyear/arena`),
  suppression du wildcard silencieux remplacé par une page 404 explicite
  avec retour.
- **UX-03** : rechargement = même écran qu'avant (état persisté cohérent,
  gate passée persistée Phase 2) — F5 ne coûte plus rien.
- **UX-04** : un seul axe de scroll par vue. Le `body` redevient scrollable
  sur les pages de contenu ; les panneaux beside ont un scroll interne
  **annoncé** (fade bas + `scrollbar-width: thin` déjà présent, à généraliser)
  et jamais deux zones de scroll adjacentes sans séparateur visuel.
- **UX-05** : hiérarchie du premier écran — un seul appel à l'action primaire
  (« Ajouter une tâche » / « Commencer »), le reste dépliable.
- **UX-06** : glossaire intégré : chaque terme mythologique (ROI LIF, M4T3R,
  PillzBot, skuad) a une ligne d'explication bénéfice utilisateur au premier
  usage (`title` seul ne suffit pas : tooltip + entrée d'aide).
- **UX-07** : une langue d'interface décidée (FR produit, EN technique entre
  parenthèses au plus) — les chaînes O.V.N.I. sont traduites uniformément.
- **UX-08** : feedbacks ≥ 300ms perceptibles : état verrouillé/actif par
  texte + icône, dés/bouton corbeille avec confirmation si la chaîne contient
  de la saisie.
- **UX-09/BLIND-09** : voir G-03 (entonnoir instrumenté) — **force** :
  chaque future décision UX se prend sur la courbe de chute réelle.
- **Force créée (phase)** : le produit redevient un outil de tâches
  présentable à un utilisateur froid, sans mode d'emploi oral.

## 5. Phase 4 — Panneaux responsive all-time (PX-01→19, RESP-01→06)

### Règle de layout unique (remplace les empilements de media queries actuelles)

| Bande | Layout beside | Hauteurs |
|---|---|---|
| ≥1280px et hauteur ≥800 | 3 colonnes (OVNI / couloir 280px / préface), charnières aux bords | pleine hauteur, scroll interne annoncé |
| 768–1279px ou hauteur <800 | 2 colonnes : tâche/utilisateur prioritaire + panneau secondaire repliable en onglet | min-height 0, contenu jamais clippé sans fade |
| <768px | 1 colonne empilée accordéon (Validation → Tâches → O.V.N.I. dépliable) | chaque section hauteur auto, page scrolle (**un** scroll) |

### Corrections pixel correspondantes

- **PX-04/PX-19 (texte incliné + 7px)** : inclinaison de repos **0° sous
  1280px et sous 800px de haut** (et déjà 0 en reduced-motion) ; plancher
  typographique : fonctionnel ≥12px, courant ≥14px — les `0.44rem/0.46rem`
  deviennent 0,75rem minimum, les libellés de chaînes passent en grille
  `minmax(7.5rem, 1fr)` avec retour à la ligne au lieu d'ellipsis.
  **Force** : lisible par tous, à toutes les tailles — la grille ne tronque plus jamais.
- **PX-05 (chaînes tronquées)** : libellés sur deux lignes autorisés,
  placeholders explicites (« Ex : Animalia »), le champ global n'efface
  plus sa valeur au profit d'un texte coupé.
- **PX-06 (cancel/OK)** : cibles ≥24px de haut, 44px pour la rangée
  d'actions de la chaîne active. **Force** : utilisable au doigt en mobilité.
- **PX-07 (dés/corbeille)** : conteneurs 40px, glyphe 20px conservé,
  libellé texte « Aléatoire » / « Effacer » visible (pas seulement `title`).
- **PX-08 (stage noir)** : hauteur minimale du carrousel préservée dans
  toutes les bandes (plancher 9rem), fond du stage = dégradé scène (pas noir
  plat), objets les plus petits en dessous de 44px rehaussés par un halo
  cliquable (hit area ≥44px invisible).
- **PX-09 (Enter illisible)** : bouton d'action finale toujours en
  `btn-gold` plein quand actif, et quand inactif : **texte d'état visible**
  (« Verrouille les 3 chaînes pour entrer ») au lieu d'un gris muet.
- **PX-10/PX-01 (bords plaqués + fond global incohérent)** : un seul fond
  global (token `--ty-ground` sombre, voir Phase 8) ; les panneaux gardent
  leur ombre portée uniquement côté intérieur (déjà le cas), bords externes
  assumés « collés » avec un liseré or continu qui fait charnière — l'effet
  devient voulu et lisible, plus subi.
- **PX-02 (HUD vertical)** : le texte « PILLZ BOT » rotatif est supprimé
  du rendu home (ou cantonné à la scène centre, `centerSpace` uniquement).
- **PX-03 (edge strips)** : transformés en vraie poignée : largeur 24px au
  tactile (`@media (pointer: coarse)`), glyphe central plus contrasté,
  `aria-label` déjà présent + tooltip au survol ; en desktop ils restent
  discrets mais **nommés** dans l'aide (?).
- **PX-14 (hero écrasé)** : en beside, le hero repasse en colonne unique
  au-dessus de 1400px seulement pour le titre ; marque Fraktur en un seul
  mot, acronyme en une ligne ≥12px, jamais les deux systèmes enchevêtrés.
- **PX-15 (formulaires invisibles)** : champs avec fond distinct du panneau
  (`--field-bg` contrasté), bordure visible au repos, placeholder d'exemple,
  label toujours visible ; l'anneau de focus reste or 3px.
- **PX-16 (boutons de coin)** : conservés (demande produit) mais accompagnés
  d'un libellé infobulle riche + focus visible ; en overlay beside, ils ne
  masquent aucun texte (kicker décalé, déjà fait — à généraliser mobile).
- **PX-17 (cartes plans)** : prix et features en ≥12px, carte non active
  en `btn-outline` lisible (pas grisé « désactivé »), un seul badge
  « Recommandé ». Si les plans restent tous gratuits, suppression de la
  section prix au profit d'une ligne « Gratuit pour toujours ».
- **PX-18 (clip bas)** : stage beside en **flex avec minimums garantis** —
  hero auto, split `min-height:0` + scroll interne annoncé ; plus jamais
  de contenu coupé sans fade en bas (règle valable toutes bandes, RESP).
- **RESP-01→06** : la règle de layout ci-dessus supprime les captures
  actuelles : tablette (fini le carrousel de 90px et la fiche coupée —
  panneau secondaire replié), téléphone (sections accordéon pleine largeur,
  Continue en bouton fixe bas d'écran plutôt qu'en pleine largeur au milieu
  du titre).

## 6. Phase 5 — Tilt/drag résilients et découvrables (FX-04, PX-16)

- **Bornes du drag** : clamp `translate` pour garder ≥120px du panneau
  visible dans le viewport (calculé sur `getBoundingClientRect` au pointerup
  + pendant le move), dans la matrice complète (y compris après resize —
  re-clamp à chaque `resize`).
- **Bouton « Recentrer la vue » visible** dans le menu de chaque panneau
  (remplace le double-clic secret comme seule issue) ; double-clic conservé.
- **Persistance saine** : clés versionnées `ty-dragtilt:v2:<id>`, purge au
  changement de bande de viewport (un état beside ne s'applique pas en phone).
- **Une affordance primaire par panneau** : boutons de coin libellés au
  survol + aide `?` (« Déplacer / Incliner ») ; les strips de bord restent
  l'affordance experte, documentée dans la même aide.
- **Texte sélectionnable** : le drag-move ne démarre que sur les poignées
  (déjà le cas) — la sélection de texte ailleurs redevient possible.
- **Force créée** : le geste signature ne peut plus perdre le panneau,
  à aucune taille, à aucun zoom — c'est la fin du « panneau évaporé ».

## 7. Phase 6 — Accessibilité complète (A11Y-01→06, PX-11/12/13)

- **A11Y-01** : après Phase 2, clavier natif restauré ; ordre de tabulation
  = ordre visuel (les `display:contents` hôtes supprimés, voir A11Y-05) ;
  piège de focus réel dans la seule modale ouverte à la fois.
- **A11Y-02** : plancher cibles 24px (44px primaires) — voir PX-06 ; les
  strips de bord passent à 24px en tactile (PX-03).
- **A11Y-03** : inclinaison 0° en <1280px / <800px de haut / reduced-motion /
  loupe (media `(resolution)` non requis : le palier hauteur suffit) ;
  le tilt reste un **choix** de l'utilisateur desktop, jamais imposé en mobile.
- **A11Y-04** : un seul `role="dialog"` à la fois (gestionnaire simple :
  ouvrir un panneau ferme/indisponibilise les autres avec `inert` déjà là,
  cohérent) ; le panneau « cover » disparaît du DOM visuel mobile.
- **A11Y-05** : préface `:host` en `display:block` (plus de `display:contents`
  ni de `pointer-events !important` de secours) — la règle écrite dans
  `styles.css:938` devient enfin vraie partout.
- **A11Y-06** : états toujours doublés couleur + texte/icône nommée
  (`aria-label` verrouillé/déverrouillé, badge texte sur les chaînes).
- **PX-11 (nom d'appelant 1,00:1)** : le bandeau haut de l'appel hérite
  d'un fond de texte **garanti** (pastille sombre locale ≥4,5:1 calculé
  par G-04) tout en restant fondu (dégradé court, pas de colonne).
- **PX-12 (halos)** : les halos colorés du jeton sont confinés au couloir
  (mask radial déjà en place sur le shade, à étendre aux divs fx) —
  plus de débordement sur les panneaux.
- **PX-13 (libellés pastilles)** : « Under 21 / 21 or over » disparaissent
  avec le faux appel (Phase 2) ; les pastilles restantes ont des libellés
  sombres sur fond clair mesurés ≥4,5:1.
- **Force créée** : un produit utilisable au clavier seul, à la loupe,
  et pour les daltoniens — mesuré, pas déclaré.

## 8. Phase 7 — Dette structurelle qui tue en silence (TECH-01→06, FX-07)

- **TECH-01** : la règle `app-root > :not(…16 exceptions)` est remplacée par
  une classe explicite `.ty-routed-frame` appliquée au seul composant
  concerné (shell routé). Nouvel enfant de `app-root` = rien à casser.
  **Force** : l'incident « rectangle paysage » devient impossible par construction.
- **TECH-02** : échelle de couches tokenisée (`--z-scene / -panels / -call`)
  dans `styles.css`, fini les 10009→40000 ; `pointer-events` gérés par
  classes d'état, plus de `!important` croisés.
- **TECH-04** : découpe de `stairs-canvas.component.ts` (2532 l.) par
  responsabilité (scène, contrôles, hud) et du CSS drawer par zone
  (reprise Phase 1) — chaque fichier < 800 lignes.
- **TECH-05** : géométrie beside en **une source** : variables dans
  `styles.css` + mixins/classes utilitaires partagées ; les `calc()` du
  couloir n'existent qu'en un endroit (les 5 sites de la correction
  rotateX/rotateY deviennent 1).
- **TECH-06** : erreurs visibles : toast + journal pour les échecs API/storage
  au lieu des `catch {}` muets ; un backend éteint affiche « serveur
  injoignable — mode local » au lieu d'une page vide.
- **FX-07** : états `smoked`/verrouillés expliqués en texte visible ;
  bouton lab sans libellé : libellé visible permanent ; sons codec :
  désactivés par défaut, toggle mute dans le header global.

## 9. Phase 8 — Angles morts (BLIND-01→12) devenus des forces

| Blind | Correction | Force |
|---|---|---|
| BLIND-01 faux appel phishing | Phase 2 supprime le mime d'UI système | Confiance : le produit ne ressemble plus à une arnaque |
| BLIND-02 légal invisible | Footer global : mentions, confidentialité, « aucune sanction sur refus d'âge », gestion IP explicite | Conformité + crédibilité instantanée |
| BLIND-03 SEO | Meta OG/Twitter, titre/description par route, `<noscript>` avec message + contenu statique clé | Liens partageables, indexation du pitch |
| BLIND-04 WebGL/no-JS | Poster statique du jeton (SVG) en fallback canvas, message si WebGL absent | Plus jamais d'écran noir technique |
| BLIND-05 favicon/manifest 404 | Fichiers présents, manifest validé, icônes PWA | Fini le signal « prototype jetable » |
| BLIND-06 impression/copie | `@media print` propre (panneau tâches seul), sélection texte partout hors poignées | Utilisable hors écran |
| BLIND-07 multi-onglets | État tilt/drag en `sessionStorage` par onglet + versionnage (Phase 5) | Deux fenêtres ne se battent plus |
| BLIND-08 fuseaux/DST | Blocs TreeYear calculés en UTC + affichage local explicite | Année juste partout dans le monde |
| BLIND-09 métriques | G-03 | Pilotage par la chute réelle |
| BLIND-10 batterie | PERF-02/05 (pause on hidden, renderer unique) | Téléphone qui ne chauffe pas sur la home |
| BLIND-11 états vides | Design d'états vides (0 tâche, 0 résultat, 1er bloc) avec CTA | Le premier écran de 90% des users devient un atout |
| BLIND-12 retour navigateur | Page 404 explicite (FX-05), états d'overlay dans l'URL quand utile | Le retour raconte une histoire cohérente |

## 10. Matrice de validation « responsive all-time » (gate de sortie)

Chaque ligne doit passer sur **toutes** les colonnes avant livraison :

| Contrôle | 320×640 | 390×844 | 768×1024 | 1024×768 | 1280×800 | 1440×900 | 1920×1080 | Zoom 200% |
|---|---|---|---|---|---|---|---|---|
| Aucun texte < 12px fonctionnel | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Aucun contenu clippé sans fade de scroll | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cibles ≥24px (44px primaires) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Panneau jamais perdable (drag borné + recentrage visible) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| F5 ne rejoue ni gate ni spectacle bloquant | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Contraste texte ≥4,5:1 (pair remove_liste G-04) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Clavier seul : créer une tâche de bout en bout | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Premier WebGL utile < 1,5 s (mobile milieu de gamme) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

## 11. Traçabilité exhaustive constat → correction → force → preuve

| ID | Destruction (analyse destructive) | Correction (ce plan) | Force créée | Gate |
|---|---|---|---|---|
| PX-01 | Fond clair vs panneaux noirs incohérents | Token `--ty-ground` unique sombre (Ph.8/5) | Un univers, plus de couture clair/noir | Capture matrice |
| PX-02 | HUD vertical parasite | Confiné à la scène centre (Ph.5) | Home propre | Capture matrice |
| PX-03 | Edge strips = pixels morts | Poignée 24px tactile + aide (Ph.5/6) | Affordance experte lisible | Tactile réel |
| PX-04 | Tout le texte incliné 12° | Repos 0° <1280px/<800px hauteur (Ph.6) | Lisibilité universelle | Matrice |
| PX-05 | Chaînes tronquées/ellipsis | Grille minmax + wrap, placeholders (Ph.5) | Saisie scientifique fiable | Capture 1024 |
| PX-06 | cancel/OK 7px ~18px | ≥12px texte, ≥24/44px cibles (Ph.5) | Utilisable au doigt | Audit cibles |
| PX-07 | Dés/corbeille illisibles | Conteneurs 40px + libellés texte | Actions comprises | Capture |
| PX-08 | Stage noir vide, objets 30px | Fond scène + hit areas 44px (Ph.5) | Carrousel manipulable | Drag CDP |
| PX-09 | Enter gris muet | Texte d'état visible + or quand actif | On sait pourquoi c'est bloqué | Parcours test |
| PX-10 | Ombre rognée au bord | Liseré-charnière continu assumé | Fini l'effet « collé subi » | Capture |
| PX-11 | Appelant 1,00:1 | Pastille texte ≥4,5:1 (Ph.6/G-04) | Nom lisible, fondu préservé | Contraste calculé |
| PX-12 | Halos débordants | Masque confiné au couloir | Une seule lumière centrale | Capture |
| PX-13 | Libellés pastilles illisibles | Supprimés avec le faux appel (Ph.2) | Sens juridique lisible | Contraste |
| PX-14 | Hero 58/42 écrasé, 3 marques | Colonne unique du titre en beside (Ph.5) | Marque lisible | Capture matrice |
| PX-15 | Champs invisibles sur noir | Fond de champ contrasté + bordure repos | On sait où taper | Test 1er user simulé |
| PX-16 | Boutons coin sans libellé | Survol riche + aide `?` (Ph.5) | Découvrabilité | Test clavier |
| PX-17 | Plans piégeux/grisés | Prix supprimés ou lisibles, badges uniques | Honnêteté commerciale | Revue contenu |
| PX-18 | Bas de panneau clippé | Flex min-height 0 + fade scroll (Ph.5) | Plus de coupe silencieuse | Captures hauteur 640-768 |
| PX-19 | Texte fonctionnel 7px | Plancher 12px/14px (Ph.5) | Lisible presbytes inclus | Audit typo |
| FX-01 | Faux appel-gate (ban/rejeu/no-check) | Vraie vérification DOB, refus poli, persistance (Ph.2) | Légalité + confiance | Tests parcours + F5 |
| FX-02 | Auth décorative, Continue bypass, démo publique | Invité explicite OU login réel ; démo locale (Ph.3) | Honnêteté du parcours | Test anonyme |
| FX-03 | 3 chaînes jargon, dés destructeurs, canvas vs drag | Glossaire, undo/confirmation, zones gestes séparées (Ph.3/5) | Entrée laboratoire compréhensible | Test 1er user |
| FX-04 | 4 affordances, drag non borné, persistance opaque | Bornes + recentrage visible + v2 par onglet (Ph.5) | Geste signature sûr | Drag CDP matrice |
| FX-05 | Routes décoratives, wildcard | Routes réelles + 404 explicite (Ph.3) | Liens fiables, retour sain | Tests routing |
| FX-06 | Tâche enterrée derrière 7 portes | Tâche d'abord (Ph.3) | Valeur en <60s | Chrono parcours |
| FX-07 | États muets, bouton sans nom, sons | Textes d'état, libellés, mute (Ph.3/8) | Prévisibilité | Revue |
| UX-01 | 7 portes avant valeur | Parcours direct (Ph.3) | Rétention | Funnel G-03 |
| UX-02 | 3 dialogues ARIA | Un dialogue à la fois (Ph.6) | Lecteur d'écran cohérent | Test lecteur d'écran |
| UX-03 | F5 = sanction | États persistés sains (Ph.2/3) | Reprise indolore | Test F5 |
| UX-04 | Scrolls imbriqués | Un axe de scroll par vue (Ph.3) | Gestes prévisibles | Matrice tactile |
| UX-05 | 3 questions simultanées | Un CTA primaire (Ph.3) | Regard guidé | Test 5 secondes |
| UX-06 | Mythologie sans glossaire | Aide intégrée bénéfice (Ph.3) | Compréhension | Test user |
| UX-07 | FR/EN mélangés | Une langue produit (Ph.3) | Finition perçue | Revue contenu |
| UX-08 | Feedbacks invisibles | États ≥300ms + confirmation | Confiance gestuelle | Revue |
| UX-09 | Aucune métrique | Entonnoir G-03 | Pilotage réel | Dashboard events |
| A11Y-01 | Clavier détourné/puni | Natif restauré (Ph.2/6) | Clavier seul viable | Test clavier |
| A11Y-02 | Cibles <24px | Plancher cibles (Ph.5/6) | Tactile viable | Audit cibles |
| A11Y-03 | Texte incliné permanent | 0° mobile/petit écran (Ph.6) | Loupe/dyslexie OK | Matrice |
| A11Y-04 | Modales simultanées, cover peint | Un dialogue, cover retiré mobile (Ph.6) | DOM = visuel | Test lecteur d'écran |
| A11Y-05 | display:contents préface | display:block + classes d'état (Ph.6) | Plus de projection perdue Chrome | Navigateurs testés |
| A11Y-06 | Statut couleur seule | Texte+icône d'état (Ph.6) | Daltonisme OK | Revue |
| PERF-01 | Build prod en échec budgets | Découpage CSS/bundle + garde CI (Ph.1) | Livrable binaire vert | `ng build` vert |
| PERF-02 | 4 contextes WebGL simultanés | Renderer à la demande + pause hidden | Batterie/GPU maîtrisés | Mesure contexes |
| PERF-03 | Chaîne critique lourde | Lazy Three/stairs/token (Ph.1) | Premier texte rapide | Timing mobile |
| PERF-04 | Blur/shadow pendant drag | Ombres statiques en anim (Ph.1) | Drag fluide | Mesure FPS drag |
| PERF-05 | Boucles infinies | Reduced-motion global | Sobriété | Test OS |
| TECH-01 | Règle :not(16) parasite | Classe explicite `.ty-routed-frame` (Ph.7) | Bug « rectangle » impossible | Revue + capture |
| TECH-02 | z-index/pointer-events war | Échelle tokenisée (Ph.7) | Couches prévisibles | Revue |
| TECH-03 | Doublon SCSS orphelin | Un fichier source (Ph.1) | Correctifs au bon endroit | Grep unique |
| TECH-04 | Monolithes 2532 l. | Découpe par responsabilité (Ph.7) | Maintenance viable | wc -l |
| TECH-05 | calc() couloir recopiés | Source unique géométrie (Ph.7) | 1 correctif = 1 endroit | Grep |
| TECH-06 | Erreurs avalées | Toast/journal, mode local explicite | Pannes comprises | Test backend off |
| RESP-01 | Tablette : chaînes micro + carrousel 90px | Layout 2 colonnes, secondaires repliables (Ph.4) | Tablette = produit complet | Captures 1024×768 |
| RESP-02 | Tablette : fiche coupée en bas | min-height 0 + scroll annoncé | Plus de coupe | Captures |
| RESP-03 | Tablette : plans sous la coupe | Onglet secondaire dépliable | Contenu atteignable | Parcours tablette |
| RESP-04 | Téléphone : rangée OVNI clippée | Accordéon 1 colonne, 1 scroll (Ph.4) | Mobile utilisable | Captures 390×844 |
| RESP-05 | Téléphone : Continue pleine largeur au milieu | CTA fixe bas d'écran | Action primaire toujours là | Captures |
| RESP-06 | Téléphone : strips/HUD parasites | Poignées nommées ≥24px, HUD confiné | Pas d'artefacts lus comme bugs | Capture |
| BLIND-01 | Faux appel = phishing visuel | Gate sobre sans mime système (Ph.2) | Confiance | Revue légale |
| BLIND-02 | Aucun texte légal | Footer RGPD/mentions (Ph.8) | Conformité | Revue |
| BLIND-03 | SEO nul | Meta OG + noscript (Ph.8) | Partage/indexation | Outils SEO |
| BLIND-04 | Sans WebGL = noir | Poster SVG fallback (Ph.8) | Échec gracieux | Test WebGL off |
| BLIND-05 | Favicon/manifest 404 | Fichiers présents (Ph.8) | Finition | Curl 200 |
| BLIND-06 | Print/copie impossibles | Print CSS, sélection libre | Hors-écran viable | Print preview |
| BLIND-07 | Conflits multi-onglets | sessionStorage par onglet (Ph.5) | États isolés | Test 2 onglets |
| BLIND-08 | Fuseaux/DST blocs | UTC stocké, local affiché (Ph.8) | Année juste | Tests dates |
| BLIND-09 | Aucune métrique | G-03 | Pilotage | Events reçus |
| BLIND-10 | Batterie WebGL | Pause hidden + renderer unique | Sobriété | Mesure |
| BLIND-11 | États vides absents | Design états vides + CTA | 1re minute réussie | Captures |
| BLIND-12 | Retour navigateur piège | 404 explicite + URL d'états | Navigation racontable | Test retour |

## 12. Ordre d'exécution (sprints) et dépendances

1. **S0 (mesures)** : G-01→G-04. Rien d'autre ne démarre sans filet.
2. **S1 (livraison)** : Ph.1 (PERF/TECH-03). Débloque tout le reste en CI.
3. **S2 (gate + parcours)** : Ph.2 + Ph.3 (FX-01/02/05/06, UX-01/03). Le produit devient ouvrable.
4. **S3 (responsive all-time)** : Ph.4 + Ph.5 (PX/RESP/FX-04). Captures matrice en gate à chaque item.
5. **S4 (accessibilité)** : Ph.6 (A11Y/PX-11/12/13).
6. **S5 (structure + angles morts)** : Ph.7 + Ph.8 (TECH, BLIND, i18n, audio).

Chaque sprint se termine par la matrice §10 complète — pas de correction
« desktop seulement » acceptée à aucun sprint.

## 13. Critères de sortie (definition of done globale)

- [ ] `npx ng build` (production) **vert**, budgets respectés.
- [ ] Captures 6 viewports + zoom 200% : zéro clip, zéro chevauchement,
      zéro texte < 12px fonctionnel.
- [ ] Contrastes texte ≥ 4,5:1 sur la liste G-04, mesurés.
- [ ] Parcours clavier seul jusqu'à la première tâche ; F5 sans pénalité ;
      panneau jamais perdable (drag borné + recentrage visible).
- [ ] Première tâche créée en < 60 s par un utilisateur froid (test à 5+ personnes).
- [ ] Entonnoir G-03 visible : les chutes Answer→tâche sont connues et suivies.
- [ ] Aucun fichier orphelin (SCSS mort, assets 404) ; un seul fond global.

## Annexe — Sources

Analyse destructive (`docs/ANALYSE_DESTRUCTIVE_PIXEL_PARCOURS_TREEYEAR.md`) :
captures 1920/1024/390, contrastes calculés, build budgets mesurés
(1,98 Mo / 39,65 kB / 22,02 kB), lignes citées
(`age-call-gate.ts:340-419,596-608`, `age-gate.service.ts:12-41`,
`app.routes.ts:5-81`, `todolist-preface.css:2`, `styles.css:189-202,938-941`).
