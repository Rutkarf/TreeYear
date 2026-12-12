# Document PhD — Axes d'amélioration & mode d'application
## Transformer le prototype TreeYear ToDoList en produit SaaS professionnel

> **Statut** : document de référence de la phase d'exécution. Il complète
> `ANALYSE_DESIGN_PHD_TREEYEAR_TODOLIST.md` (100 axes de design existants,
> conservés comme catalogue) et opérationnalise
> `ANALYSE_DESTRUCTIVE_PIXEL_PARCOURS_TREEYEAR.md` (constats PX/FX/UX/A11Y/
> PERF/TECH/RESP/BLIND) + `PLAN_CORRECTIF_RESILIENT_RESPONSIVE_TREEYEAR.md`.
> **Chaque axe ci-dessous dit comment l'appliquer**, par pas ordonnés,
> avec la force créée et le gate de preuve qui le clôture.
>
> **Branche** : `cursor/treeyear-plan-resilient-responsive` — 12/12/2026.

---

## Résumé exécutif

Le prototype démontre une ambition visuelle réelle (scène spatiale, panneaux
inclinés à charnières, jeton 3D, année en 87 600 blocs) mais échoue sur les
trois conditions d'un SaaS professionnel :

1. **Il ne se livre pas** : le build de production échoue sur les budgets
   (bundle initial 1,98 Mo > 1,50 Mo ; CSS drawer 39,65 kB > 20 kB).
2. **Il ne se comprend pas** : sept portes (faux appel → plans → trois chaînes
   scientifiques verrouillées) avant la première tâche, alors que le produit
   se présente comme un gestionnaire de tâches.
3. **Il ne se fait pas confiance** : gate d'âge qui ne vérifie rien et bannit
   l'IP des refusants, auth contournable par « Continue », aucun texte légal,
   aucun funnel mesuré.

La transformation ne demande pas un nouveau produit. Elle demande de
**resserrer le prototype existant autour de sa valeur** (tâches + année
TreeYear), de le rendre livrable, lisible et mesurable à toutes les tailles
d'écran — le « responsive all-time » : chaque axe est validé sur la matrice
320→1920px, jamais sur un seul viewport.

**63 axes** en 14 domaines, ordonnés en 6 phases d'exécution (§16).
Durée indicative totale : **10–14 semaines-homme** à équipe réduite,
dont 70% avant le premier axe « visible » (mesures, build, gate, parcours).

---

## 1. Cadre théorique (pourquoi ces axes, pas d'autres)

| Référentiel | Principe mobilisé | Axe(s) |
|---|---|---|
| Norman — *action cycle* | L'utilisateur doit voir l'état du système et le résultat de son action sans inférence | A, E |
| Nielsen — heuristiques | Prévention des erreurs > messages d'erreur ; reconnaissance > rappel | A, F, L |
| WCAG 2.2 / RGAA | Contraste 4,5:1, cibles 24px AA / 44px AAA, focus visible, pas de piège clavier | F, C |
| Fitts / Hick | Temps d'acquisition ∝ distance/taille ; chaque choix simultané coûte | A, E |
| Progressive enhancement | Le contenu utile ne dépend ni de WebGL, ni du réseau, ni du JS d'animation | D, H, I |
| Design tokens (W3C DTCG) | Une seule source de vérité couleur/typo/espace/z-index | B |
| Container queries + fluid type | Le layout répond au conteneur, pas seulement au viewport | D |
| Core Web Vitals (INP/LCP/CLS) | Budgets mesurés en CI = promesse tenue à chaque PR | H |
| SaaS ops (SLO, backups, observabilité) | Un service professionnel se prouve en exploitation, pas en démo | J, N |

## 2. État des lieux mesuré (rappel chiffré, sources dans l'analyse destructive)

- Build prod : **échec** (1,98 Mo / 1,50 Mo ; 39,65 kB / 20 kB ; 22,02 kB / 20 kB).
- Contraste appelant sur fond global : **1,00:1** sans voile.
- Texte fonctionnel minimal : **7px** (`0.44rem`, drawer tablette).
- WebGL : **4 fichiers** créent des renderers, 8 sites `createElement('canvas')`.
- Monolithes : `stairs-canvas.component.ts` 2532 l., `styles.css` 1546 l.
- Parcours : 7 portes avant la 1ʳᵉ tâche ; gate rejouée à chaque F5 ;
  `markPassed()` sans aucun contrôle d'âge ; Decline = ban IP + `about:blank` ;
  Échap = Decline ; Espace/Entrée détournés au niveau document.

## 3. Axe transversal — la matrice « responsive all-time »

Tous les axes UI se referment par la même recette (§17). La matrice :
320×640, 390×844, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080,
zoom navigateur 200%, portrait+paysage. **Règle d'or** : une correction
est livrée quand elle est vérifiée sur les 8 colonnes, pas quand elle
« passe » sur le reviewer.

---

## DOMAINE A — Produit & parcours (la tâche d'abord)

### A1. Accueil = shell tâches, spectacle en secondaire
- **Constat** : UX-01/FX-06 — 7 portes avant la 1ʳᵉ tâche.
- **Application** : (1) route `/` → shell tâches direct (mode invité local :
  tâches en `localStorage`, synchronisées après login) ; (2) la scène
  spatiale/OVNI devient une destination (`/lab`) liée depuis le shell ;
  (3) mesurer le temps jusqu'à la 1ʳᵉ tâche créée (gate < 60 s en test froid à 5 personnes).
- **Force** : la promesse produit est tenue en une minute. **Gate** : chrono parcours + funnel G-03.
- **Effort** : M (3–5 j). **Dépend** : A2, I2.

### A2. Auth honnête : invité explicite ou compte réel
- **Constat** : FX-02 — « Continue » contourne tout ; démo publique pré-remplie.
- **Application** : (1) deux boutons nommés (« Continuer en invité », « Se connecter ») ;
  (2) le mode invité écrit en local et le dit (« tes tâches restent sur cet appareil ») ;
  (3) suppression du compte démo en ligne, remplacé par un espace démo local jetable ;
  (4) erreurs d'auth en texte ≥14px avec rôle `alert` visible, pas en `.meta` 12px.
- **Force** : plus de formulaire-piège ; la confiance suit le parcours réel. **Gate** : test anonyme + test connecté.
- **Effort** : M (3–4 j). **Dépend** : J1.

### A3. Plans : dire vrai ou ne pas afficher de prix
- **Constat** : FX-02 — trois plans « Free » avec features inventées.
- **Application** : (1) décision produit écrite (ADR) : gratuit unique OU plans réels ;
  (2) si gratuit : suppression de la grille de prix, une phrase « Gratuit, sans carte » ;
  (3) si plans réels : branchement J6 (billing) avant toute promesse affichée.
- **Force** : honnêteté commerciale = crédibilité SaaS. **Gate** : revue contenu/légal.
- **Effort** : S (1 j) si gratuit ; L si billing. **Dépend** : J6 (conditionnel).

### A4. Suppression de l'entonnoir O.V.N.I. obligatoire
- **Constat** : FX-03 — 3 chaînes scientifiques verrouillantes avant « Enter ».
- **Application** : (1) le laboratoire devient une destination optionnelle,
  pas un péage ; (2) les chaînes deviennent des filtres/entrées
  pré-remplissables, jamais bloquantes ; (3) bouton « Entrer » toujours
  actif, l'état incomplet expliqué en texte (cf. PX-09).
- **Force** : la curiosité redevient un plaisir, plus un examen. **Gate** : parcours lab en < 20 s sans saisie.
- **Effort** : M (3 j). **Dépend** : A1.

### A5. Entonnoir instrumenté de bout en bout
- **Constat** : UX-09/BLIND-09 — aucune métrique.
- **Application** : (1) nomenclature d'événements (`gate_*`, `task_*`, `lab_*`)
  versionnée dans un module `analytics.ts` unique ; (2) envoi anonymisé,
  opt-out respecté (RGPD) ; (3) tableau de chute revu à chaque release.
- **Force** : chaque axe suivant se priorise sur la chute réelle. **Gate** : événements reçus en staging.
- **Effort** : S–M (2–3 j). **Dépend** : A1.

## DOMAINE B — Design system & fondations visuelles

### B1. Un seul fond global tokenisé
- **Constat** : PX-01 — coins clairs vs panneaux noirs.
- **Application** : (1) créer `--ty-ground` (+ déclinaisons) dans `styles.css`
  comme fond **unique** de l'app (le dégradé choisi : nuit étoilée sombre
  plein écran) ; (2) body, scène et couloir d'appel consomment ce token —
  fini les fonds concurrents (perle claire du body, rectangle particle,
  voiles ad hoc) ; (3) les panneaux restent des objets sombres **sur** ce fond.
- **Force** : un univers visuel cohérent à toutes les tailles. **Gate** : captures matrice sans couture clair/noir.
- **Effort** : M (3 j).

### B2. Échelle de couches tokenisée (fin de la guerre z-index)
- **Constat** : TECH-02 — 2 / 10009 / 10010 / 30000 / 40000 + `!important` croisés.
- **Application** : (1) tokens `--z-scene:0`, `--z-panels:10`, `--z-call:20`,
  `--z-toast:30` ; (2) suppression des `pointer-events !important` au profit
  de classes d'état (`is-inert`, `is-cover`) ; (3) règle écrite : tout nouveau
  z-index ≥ 100 en revue = refus.
- **Force** : les couches deviennent prévisibles. **Gate** : grep z-index ne sort que les tokens.
- **Effort** : M (3–4 j).

### B3. Suppression de la règle-piège `app-root > :not(16 exceptions)`
- **Constat** : TECH-01 — l'incident « rectangle paysage » particle-background.
- **Application** : (1) classe explicite `.ty-routed-frame` sur le seul
  composant routé qui en a besoin (shell) ; (2) suppression des 6 listes
  `:not(...)` de `styles.css` ; (3) les enfants directs de `app-root`
  retrouvent leurs styles propres par défaut.
- **Force** : impossible par construction de réintroduire le bug. **Gate** : captures racine inchangées, grep liste vide.
- **Effort** : M (2–3 j). **Dépend** : B2.

### B4. Géométrie beside en source unique
- **Constat** : TECH-05 — `calc()` du couloir recopiés dans 2 composants × media queries.
- **Application** : (1) variables `--beside-corridor/inset` déjà là : n'en
  garder qu'un consommateur par dimension via classes utilitaires
  (`.beside-left`, `.beside-right`) dans `styles.css` ; (2) les transforms
  `rotateX∘rotateY` (ordre charnière) en **un seul** endroit documenté ;
  (3) les composants ne déclarent que contenu, pas géométrie.
- **Force** : une correction géométrique = un fichier. **Gate** : grep `ty-beside-corridor` = définitions + utilitaires seulement.
- **Effort** : M (3 j). **Dépend** : B2.

### B5. États visuels nommés, jamais par la seule couleur
- **Constat** : A11Y-06/FX-07 — cadenas, bordures d'état, plans grisés.
- **Application** : (1) chaque état a un libellé texte court visible
  (« Verrouillé », « Actif », « Démo ») ; (2) l'icône double la couleur ;
  (3) les boutons inactifs gardent un contraste ≥3:1 (état, pas invisibilité).
- **Force** : daltoniens et lecteurs d'écran inclus par construction. **Gate** : audit A11Y-06 revu.
- **Effort** : S–M (2 j).

### B6. Suppression des doublons morts (SCSS orphelin, HUD parasite)
- **Constat** : TECH-03 (`.scss` 27,2 kB jamais utilisé), PX-02 (HUD vertical).
- **Application** : (1) supprimer `age-call-gate.scss` (ou le désigner source
  unique et générer le CSS en build — un seul choix, écrit en ADR) ;
  (2) cantonner le HUD stairs à la scène centre ; (3) grep CI anti-fichiers
  orphelins (`*.scss` non référencés).
- **Force** : plus de correctif appliqué au mauvais fichier. **Gate** : repo sans doublon.
- **Effort** : S (0,5 j).

## DOMAINE C — Typographie & lisibilité

### C1. Plancher typographique fonctionnel
- **Constat** : PX-19 — 7px fonctionnels.
- **Application** : (1) échelle : micro 12px min (fonctionnel), courant 14–16px,
  titre fluide en `clamp()` ; (2) remplacer les `0.44rem/0.46rem/0.5rem`
  (drawer tablette, `organism-select-drawer.css:897,2057,2230,2660`) par
  l'échelle ; (3) lint CSS de recette : tout `font-size < 12px` hors
  décoratif explicite (`data-deco`) fait échouer la revue.
- **Force** : lisible presbytes et malvoyants inclus. **Gate** : audit matrice, grep seuils.
- **Effort** : M (3 j) — retouches en cascade, capturées par G-01.

### C2. Une famille pour l'UI, la marque en accent
- **Constat** : PX-14 — Fraktur + Orbitron + Roboto empilés sur 40px.
- **Application** : (1) Roboto = UI 95% ; Orbitron = titres de section
  uniquement ; Fraktur = logo seul, jamais pour un titre fonctionnel ;
  (2) retirer les graisses inutilisées des polices chargées (H3).
- **Force** : hiérarchie instantanée. **Gate** : revue captures.
- **Effort** : S (1 j).

### C3. Textes jamais tronqués sur les champs critiques
- **Constat** : PX-05 — ellipsis sur les libellés de recherche.
- **Application** : (1) `text-overflow` interdit sur labels de champs ;
  retour à la ligne + grille `minmax(7.5rem,1fr)` ; (2) placeholders
  d'exemple concrets ; (3) la valeur saisie n'est jamais masquée par un suffixe.
- **Force** : saisie de noms scientifiques fiable. **Gate** : captures 1024px.
- **Effort** : S–M (2 j). **Dépend** : C1.

## DOMAINE D — Responsive all-time

### D1. Règle de layout unique à trois bandes
- **Constat** : RESP-01→06.
- **Application** : (1) ≥1280px & hauteur ≥800 : 3 colonnes beside ;
  (2) 768–1279px ou hauteur <800 : 2 colonnes, panneau secondaire en
  onglet repliable ; (3) <768px : 1 colonne accordéon, un seul scroll page ;
  (4) les media queries actuelles (empilement de paliers contradictoires)
  sont remplacées par cette table, codée **une fois** (B4).
- **Force** : plus de layout « surprise » à une taille donnée. **Gate** : matrice complète §17.
- **Effort** : L (6–8 j). **Dépend** : B4, C1.

### D2. Container queries pour les panneaux
- **Constat** : les panneaux changent de forme selon le viewport ET selon
  l'état beside/empilé — les media queries viewport ne suffisent pas.
- **Application** : (1) `@container` sur `.tiroir` et `.ty-preface__stage`
  pour les grilles internes (chaînes, cartes) ; (2) suppression des paliers
  dupliqués par composant.
- **Force** : le composant est correct **dans n'importe quel** parent/bande.
  **Gate** : même panneau en 3 contextes sans retouche interne.
- **Effort** : M (3 j). **Dépend** : D1.

### D3. Hauteurs garanties, jamais de coupe silencieuse
- **Constat** : PX-18/RESP-02 — contenus coupés au pixel sans indice.
- **Application** : (1) tout conteneur scrollable a `min-height:0` + fade bas
  + (en tactile) indicateur ; (2) les sections critiques (actions primaires)
  sont `flex:0 0 auto` hors zone clippable ; (3) test hauteur 640px dans la matrice.
- **Force** : fini le contenu invisible. **Gate** : captures 640px de haut.
- **Effort** : M (2–3 j).

### D4. Tactile d'abord sous 768px
- **Constat** : PX-06/RESP-04 — micro-cibles et strips de 13px en mobile.
- **Application** : (1) `@media (pointer: coarse)` : cibles ≥44px, strips
  de bord 24px, boutons de coin 44px ; (2) le carousel se pilote au swipe
  horizontal (geste natif) plutôt qu'au drag fin ; (3) aucun geste
  double-clic requis en mobile (les actions en ont un équivalent bouton).
- **Force** : pouce = organe de premier rang. **Gate** : captures + parcours tactile 390px.
- **Effort** : M (3 j).

### D5. Paysage court (1280×720, tablette paysage)
- **Constat** : compaction existante mais fragile (modules masqués par paliers).
- **Application** : (1) la bande « hauteur <800 » de D1 prend le relais
  partout (plus de paliers <900/<820 ad hoc empilés) ; (2) ordre de
  masquage documenté : décoratif d'abord, jamais les actions primaires.
- **Force** : une seule logique de hauteur courte. **Gate** : 1280×720 + 1024×768 captures.
- **Effort** : M (2 j). **Dépend** : D1.

## DOMAINE E — Interaction & gestes

### E1. Drag-move borné, panneau jamais perdable
- **Constat** : FX-04 — `translate` non clampé, panneau évaporable.
- **Application** : (1) clamp pendant le move : ≥120px du panneau visibles
  (viewport − marges), calculé sur le rect projeté (tilt inclus) ;
  (2) re-clamp à chaque `resize`/rotation ; (3) bouton visible
  « Recentrer la vue » dans chaque panneau.
- **Force** : le geste signature devient sûr à toutes les tailles. **Gate** : drags CDP extrêmes matrice.
- **Effort** : M (2–3 j). **Dépend** : B2.

### E2. Persistance d'état saine et versionnée
- **Constat** : FX-04/BLIND-07 — localStorage partagé, états opaques.
- **Application** : (1) clés `v2` par onglet (`sessionStorage` pour la
  position, `localStorage` seulement pour la préférence d'inclinaison
  bornée ±75°) ; (2) purge au changement de bande de largeur ;
  (3) le bouton Recentrer efface aussi le stockage.
- **Force** : retour sur le produit = état prévisible. **Gate** : test 2 onglets + resize.
- **Effort** : S (1 j). **Dépend** : E1.

### E3. Une affordance primaire nommée par panneau
- **Constat** : FX-04/PX-16 — 4 systèmes concurrents muets.
- **Application** : (1) boutons de coin = affordance primaire, avec
  infobulle riche + entrée d'aide `?` (« Déplacer — Incliner ») ;
  (2) strips de bord = affordance experte, annoncée dans la même aide ;
  (3) le header garde son drag mais n'est plus le seul chemin.
- **Force** : découvrabilité en 5 secondes. **Gate** : test utilisateur froid.
- **Effort** : S (1–2 j).

### E4. Zones de gestes non concurrentes
- **Constat** : FX-03 — canvas carrousel vs drag panneau vs scroll corps.
- **Application** : (1) carte des zones par panneau (écrite, §17) ;
  (2) le canvas ne capture que les gestes commencés sur lui, le scroll du
  corps garde la priorité verticale tactile ; (3) aucun double-clic requis
  (équivalents boutons).
- **Force** : le doigt ne se trompe plus de régime. **Gate** : parcours tactile matrice.
- **Effort** : M (3 j).

## DOMAINE F — Accessibilité (WCAG 2.2 AA a minima)

### F1. Clavier natif restauré, un seul dialogue à la fois
- **Constat** : A11Y-01/UX-02 — hijack Espace/Entrée/Échap, 3 modales ARIA.
- **Application** : (1) suppression du `HostListener` document (Ph.2) ;
  (2) gestionnaire de dialogues : ouvrir = fermer/inertiser les autres ;
  (3) piège de focus réel + retour du focus à l'ouvreur ; (4) Échap ferme.
- **Force** : clavier seul jusqu'à la tâche. **Gate** : parcours clavier complet matrice.
- **Effort** : M (4 j). **Dépend** : A2/F5.

### F2. Contrastes garantis sur fond global
- **Constat** : PX-11 — 1,00:1 mesuré.
- **Application** : (1) liste des paires texte/fond du thème dans G-04
  (script CI) ; (2) tout texte sur fond global clair reçoit une pastille
  sombre locale ≥4,5:1 ou passe en encre sombre selon le fond effectif ;
  (3) le gate §17 échoue si une paire passe < 4,5:1.
- **Force** : lisible sur le fond fusionné, sans renoncer à la fusion. **Gate** : rapport contraste.
- **Effort** : S–M (2 j). **Dépend** : B1, G-04.

### F3. Cibles et texte aux seuils WCAG
- **Constat** : A11Y-02/PX-06.
- **Application** : plancher 24px toutes cibles, 44px primaires et tactile
  (D4) ; audit automatisé des tailles de boutons sur les captures DOM.
  **Force** : Fitts respecté partout. **Gate** : audit cibles matrice.
- **Effort** : inclus C1/D4 (1 j de recette).

### F4. `display:contents` supprimé de la préface
- **Constat** : A11Y-05 — contredit l'avertissement de `styles.css:938`.
- **Application** : hôte en `display:block`, `pointer-events` par classes
  d'état (B2), suppression des `!important` de secours.
- **Force** : plus de chute d'enfants Chrome, ordre DOM sain. **Gate** : test Chrome/Firefox/Safari.
- **Effort** : S–M (2 j). **Dépend** : B2.

### F5. Inclinaison jamais imposée aux sensibles
- **Constat** : A11Y-03.
- **Application** : repos 0° sous les seuils D1 + reduced-motion global
  (H5) ; le tilt utilisateur reste borné ±75° et désactivable
  (« Vue plane » dans l'aide E3).
- **Force** : loupe, dyslexie, basse vision respectées. **Gate** : captures + test loupe.
- **Effort** : S (1 j, styles) inclus D1.

## DOMAINE G — Motion & 3D raisonnée

### G1. Un renderer à la fois, éteint hors écran
- **Constat** : PERF-02 — 4 contextes WebGL.
- **Application** : (1) registre de scènes : une seule active (appel XOR
  carrousel XOR stairs) ; (2) `visibilitychange` → pause toutes ;
  (3) destruction propre des contextes à la fermeture des panneaux.
- **Force** : budget GPU/batterie borné et prévisible. **Gate** : mesure contextes actifs home = 1 (+ particules 2D).
- **Effort** : L (5–7 j). **Dépend** : H1.

### G2. Animation utile, jamais bloquante
- **Constat** : FX-01e — dive/handoff séquentiels non interruptibles.
- **Application** : toute séquence décorative est skippable (clic, Échap,
  touche) et le contenu est interactif pendant l'animation.
- **Force** : le spectacle ne retient plus personne. **Gate** : chrono Answer→interaction < 1 s si skip.
- **Effort** : M (2 j). **Dépend** : A2.

### G3. Fallbacks WebGL et poster statique
- **Constat** : BLIND-04 — canvas noir si WebGL absent.
- **Application** : (1) détection `WebGLRenderingContext` au boot ;
  (2) poster SVG du jeton/carrousel statique en repli ;
  (3) message explicite si les deux échouent.
- **Force** : panne gracieuse partout. **Gate** : test WebGL désactivé.
- **Effort** : M (2–3 j).

## DOMAINE H — Performance & livraison

### H1. Budgets build restaurés et gardés en CI
- **Constat** : PERF-01 — builds prod en échec mesurés.
- **Application** : (1) découpage CSS par zone (Ph.1) jusqu'à <20 kB/fichier,
  bundle initial <1,5 Mo d'abord par lazy-loading stairs/token/carrousel ;
  (2) budgets `angular.json` maintenus comme **erreurs** (pas relevés pour
  faire passer) ; (3) PR bloquée si budget dépassé.
- **Force** : la livraison redevient un fait, pas une intention. **Gate** : `npx ng build` vert en CI.
- **Effort** : L (5–8 j). **Dépend** : G1.

### H2. Chemin critique mobile < 1,5 s au premier texte
- **Constat** : PERF-03.
- **Application** : polices subset + préchargement du seul texte critique ;
  Three.js et assets `.stl/.gltf` chargés **après** le premier rendu utile
  ou à l'interaction ; squelette de chargement sobre.
- **Force** : première valeur perçue rapide en 4G. **Gate** : Lighthouse mobile local (LCP < 2,5 s cible).
- **Effort** : M (3 j). **Dépend** : H1.

### H3. Polices : le nécessaire, rien de plus
- **Constat** : 3 familles × graisses multiples dans `index.html`.
- **Application** : ne garder que Roboto 400/500/700 (UI), Orbitron 700
  (titres), Fraktur 400 (logo) ; `font-display: swap` conservé.
- **Force** : −100 kB typiques et hiérarchie claire (C2). **Gate** : poids polices audité.
- **Effort** : S (0,5 j).

### H4. Animations GPU-safe pendant les gestes
- **Constat** : PERF-04 — blur/shadow pendant le drag signature.
- **Application** : pendant drag/tilt, désactiver filtres et ombres
  complexes (classe `is-moving`) ; retour à la pose complète au repos.
- **Force** : geste fluide sur GPU intégré. **Gate** : mesure FPS pendant drag CDP.
- **Effort** : S–M (2 j).

### H5. Reduced-motion global réel
- **Constat** : PERF-05.
- **Application** : une media query globale coupe boucles infinies,
  autoRotate et transitions longues ; le tilt part à 0° (F5).
- **Force** : conformité motion complète. **Gate** : test OS reduced-motion.
- **Effort** : S (1 j).

## DOMAINE I — Architecture frontend

### I1. Routes réelles, un composant par écran métier
- **Constat** : FX-05 — tout le shell sur `ShellComponent`, wildcard muet.
- **Application** : (1) `/` tâches, `/tasks/:id` détail, `/treeyear` année,
  `/treeyear/arena` arène, `/lab` O.V.N.I. — composants distincts ou
  paramétrés explicitement ; (2) page 404 dédiée ; (3) les routes gardées
  restent gardées, l'invité d'A2 a son mode local assumé.
- **Force** : URLs partageables et retour navigateur sain. **Gate** : tests routing + deep links.
- **Effort** : L (6–8 j). **Dépend** : A1.

### I2. Découper les monolithes
- **Constat** : TECH-04 — stairs 2532 l., drawer 1501 l. TS + 2709 l. CSS.
- **Application** : stairs → scène/contrôles/HUD ; drawer → bandeau/chaînes/
  stage/fiche ; chaque fichier < 800 lignes, revu enowned par son axe.
- **Force** : modifications localisées, revues possibles. **Gate** : wc -l par fichier.
- **Effort** : L (6 j) — incrémental par zone, jamais big-bang.

### I3. État et erreurs visibles
- **Constat** : TECH-06 — `catch {}` muets, API 404 silencieuses.
- **Application** : (1) service d'erreurs unique → toast + journal ;
  (2) états `loading/empty/error` dessinés pour tâches, recherche, lab ;
  (3) mode local explicite quand l'API est injoignable.
- **Force** : plus de page « vide sans raison ». **Gate** : test backend éteint.
- **Effort** : M (3 j).

### I4. Tests qui protègent la matrice
- **Constat** : aucun filet — chaque régression (§5/§6) a été découverte à l'œil.
- **Application** : (1) tests unitaires directive DragTilt (clamp, bornes E1) ;
  (2) snapshots visuels matrice (G-01) en CI locale ;
  (3) test E2E du parcours critique (gate → tâche, clavier seul).
- **Force** : la régression devient un échec de build, pas une surprise. **Gate** : suite verte en CI.
- **Effort** : M–L (4–6 j), incrémental.

### I5. `<noscript>`, manifest et finitions PWA
- **Constat** : BLIND-03/04/05 — page blanche sans JS, 404 favicon/manifest.
- **Application** : (1) `<noscript>` avec message + pitch statique ;
  (2) favicon + manifest complets validés ; (3) meta OG par route principale.
- **Force** : partageable, installable, jamais blanche. **Gate** : curl 200 + JS off.
- **Effort** : S (1 j).

## DOMAINE J — Backend & plateforme SaaS

### J1. Auth réelle et sessions sûres
- **Constat** : FX-02 — auth contournable de fait.
- **Application** : (1) session cookie `HttpOnly + Secure + SameSite`
  (CI4), pas de token en localStorage ; (2) mots de passe hashés (CI4
  `password_hash`), rate-limit login, messages d'erreur non énumératifs ;
  (3) endpoint `/api/auth/me` comme source de vérité unique du front.
- **Force** : comptes protégeables, invité et connecté distingués. **Gate** : tests auth API.
- **Effort** : M (4 j).

### J2. Isolation multi-utilisateur vérifiable
- **Constat** : promesse « tâches isolées par utilisateur » (CDC) non prouvée
  côté parcours actuel.
- **Application** : (1) requêtes tâches toujours scopées `user_id` ;
  (2) test d'isolation automatisé (user A ne voit jamais les tâches B,
  y compris par `/tasks/:id` deviné) ; (3) guildes/squads : rôles explicites.
- **Force** : la promesse SaaS centrale devient testable. **Gate** : suite d'isolation verte.
- **Effort** : M (3 j).

### J3. Environnements et déploiement reproductible
- **Constat** : build prod rouge (PERF-01) = pas de pipeline livrable.
- **Application** : (1) `.env` par environnement (dev/staging/prod),
  secrets hors repo ; (2) déploiement documenté une commande
  (CI4 + front statique) ; (3) migrations versionnées, seed démo séparé du seed prod.
- **Force** : on peut livrer vendredi sans y penser. **Gate** : déploiement staging en une commande.
- **Effort** : M (3 j). **Dépend** : H1.

### J4. Sauvegardes et restauration prouvées
- **Constat** : BLIND implicite — aucune mention de backup dans le périmètre inspecté.
- **Application** : (1) dump quotidien chiffré + rétention 30 j ;
  (2) restauration testée trimestriellement (procédure écrite) ;
  (3) export utilisateur de ses tâches (JSON/CSV) dans le profil.
- **Force** : un SaaS qui peut promettre « tes données survivent ». **Gate** : restauration chronométrée réussie.
- **Effort** : M (2–3 j).

### J5. Observabilité : logs, métriques, alertes
- **Constat** : TECH-06/BLIND-09 côté serveur muet.
- **Application** : (1) logs structurés CI4 (erreurs 5xx alertées) ;
  (2) uptime check sur `/api/auth/me` ; (3) page d'état publique simple.
- **Force** : les pannes se voient avant les utilisateurs. **Gate** : alerte de test reçue.
- **Effort** : S–M (2 j).

### J6. Monétisation seulement si réelle
- **Constat** : plans « Free » fictifs (A3).
- **Application** : (1) décider (ADR) : gratuit assumé OU plans payants ;
  (2) si payant : provider (Stripe), webhooks signés, downgrade propre ;
  (3) aucun prix affiché avant le branchement effectif.
- **Force** : pas de promesse commerciale creuse. **Gate** : parcours achat bout-en-bout en staging.
- **Effort** : L (8–12 j) si billing ; S si gratuit assumé.

## DOMAINE K — Sécurité & conformité

### K1. Suppression du ban IP et du kick
- **Constat** : FX-01/BLIND-01 — sanction sur refus d'âge, renvoi `about:blank`.
- **Application** : (1) retrait du POST `/api/access/age-decline` et de
  `kickOffSite()` ; (2) le refus affiche la page sobre de Phase 2 ;
  (3) audit du backend `AccessController` pour tout reliquat de ban.
- **Force** : plus de risque légal/réputationnel majeur. **Gate** : grep ban/kick vide + test refus.
- **Effort** : S (1 j). **Dépend** : F1 (gate).

### K2. Page légale et RGPD de bout en bout
- **Constat** : BLIND-02 — aucun texte légal.
- **Application** : (1) mentions, confidentialité, cookies/localStorage
  expliqués en langage clair ; (2) consentement analytics (A5) réel ;
  (3) suppression de compte + export (J4) dans le profil.
- **Force** : conformité de façade ET de fond. **Gate** : revue légale des pages.
- **Effort** : M (2 j + rédaction).

### K3. En-têtes et surface d'attaque
- **Application** : (1) CSP adaptée (WebGL + polices), `X-Content-Type-Options`,
  `Referrer-Policy` ; (2) `composer audit` / `npm audit` en CI ;
  (3) dépendances épinglées, mise à jour mensuelle planifiée.
- **Force** : posture SaaS standard vérifiable. **Gate** : scan headers vert.
- **Effort** : S–M (2 j).

### K4. Données personnelles minimisées
- **Application** : (1) inventaire des données collectées (compte, tâches,
  analytics, logs) avec durées de conservation ; (2) aucun identifiant
  publicitaire ; (3) logs sans contenu de tâches.
- **Force** : surface RGPD minimale. **Gate** : inventaire publié (K2).
- **Effort** : S (1 j).

### K5. Robustesse abuse (leçons du ban IP, sans punir)
- **Application** : (1) rate-limit login/inscription (J1) plutôt que bans ;
  (2) anti-spam formulaire par délai + honeypot ; (3) journal des échecs
  d'auth consultable (J5).
- **Force** : protection sans punition arbitraire. **Gate** : test rate-limit.
- **Effort** : S (1 j).

## DOMAINE L — Langue & contenu

### L1. Une langue d'interface (FR), EN technique assumé
- **Constat** : UX-07 — FR/EN mélangés dans la même rangée de chaînes.
- **Application** : (1) décision ADR : FR pour tout l'utilisateur ;
  (2) les rangs scientifiques gardent le latin/EN **entre parenthèses** ;
  (3) relecture complète des libellés (bandeaux, boutons, erreurs).
- **Force** : finition professionnelle immédiate. **Gate** : revue contenu.
- **Effort** : M (2 j).

### L2. Glossaire produit intégré
- **Constat** : UX-06 — ROI LIF, M4T3R, PillzBot, skuad sans explication.
- **Application** : (1) dictionnaire in-app (une phrase bénéfice par terme) ;
  (2) liens contextuels depuis les écrans qui les utilisent ;
  (3) le glossaire réutilise les textes du CDC existant.
- **Force** : la mythologie devient un atout au lieu d'un mur. **Gate** : test compréhension 5 personnes.
- **Effort** : S–M (2 j).

### L3. Microcopy d'état toujours présente
- **Constat** : UX-08/FX-07 — états muets.
- **Application** : chaque contrôle a un libellé visible ou un `aria-label`
  + infobulle ; chaque blocage affiche sa raison en texte (§5 PX-09 généralisé).
- **Force** : l'interface explique, elle ne subit pas. **Gate** : revue des états.
- **Effort** : S (1 j), inclus B5.

## DOMAINE M — Qualité & recette

### M1. Matrice visuelle en CI (snapshots)
- **Application** : G-01 industrialisé : captures 8 colonnes × écrans clés
  (home, gate, shell vide, shell avec tâches, lab) comparées en diff ;
  tolérance pixel documentée.
- **Force** : chaque régression visuelle est un diff nommé. **Gate** : CI verte sur diffs approuvés.
- **Effort** : M (3 j). **Dépend** : G-01.

### M2. Tests E2E du parcours critique
- **Application** : scénarios : gate refus poli → pas de ban ; gate OK →
  tâche créée (invité puis compte) ; clavier seul ; F5 sans pénalité ;
  panneau non perdable (E1).
- **Force** : le parcours qui tue aujourd'hui est verrouillé par des tests. **Gate** : suite E2E verte.
- **Effort** : M (3–4 j). **Dépend** : A1, F1.

### M3. Audits programmés (a11y, perf, SEO)
- **Application** : Lighthouse CI seuils (a11y ≥ 90, perf mobile ≥ 80 cible
  progressive), audit contraste G-04, vérif liens/manifest.
- **Force** : la qualité devient une courbe suivie. **Gate** : rapports archivés par release.
- **Effort** : S (1 j).

### M4. Definition of Done produit (même pour un correctif)
- **Application** : checklist PR : matrice visuelle, contraste si texte
  touché, clavier si focus touché, build prod vert, funnel si parcours touché.
- **Force** : plus de régression « on n'avait pas vu ». **Gate** : checklist appliquée en revue.
- **Effort** : S (0,5 j, processus).

## DOMAINE N — Pilotage & produit SaaS

### N1. SLO et revue de fiabilité
- **Application** : (1) cible uptime 99,9% affichée (J5) ;
  (2) revue mensuelle incidents + dettes ; (3) plan de rollback pour
  chaque déploiement (version précédente restaurable en < 15 min).
- **Force** : exploitable comme un service, pas comme une maquette. **Gate** : rollback testé.
- **Effort** : S–M (2 j) + récurrent.

### N2. Support et feedback utilisateurs
- **Application** : (1) adresse de support visible + formulaire ;
  (2) canal de retour produit (les boutons de coin auront leur `?`) ;
  (3) temps de réponse cible publié.
- **Force** : les killers UX remontent des utilisateurs, pas des captures.
- **Gate** : aller-retour de support testé. **Effort** : S (1 j).

### N3. Documentation utilisateur minimale
- **Application** : (1) aide en ligne : première tâche, année TreeYear,
  laboratoire, gestes (tilt/drag) ; (2) captures issues de la matrice M1
  (toujours à jour par construction).
- **Force** : autonomie utilisateur. **Gate** : aide liée depuis chaque écran.
- **Effort** : M (3 j rédaction).

### N4. Roadmap publique et versioning
- **Application** : (1) changelog par release ; (2) version sémantique
  affichée dans le footer ; (3) feuille de route sobre (pas de promesses
  de plans fictifs, cf. A3).
- **Force** : crédibilité de produit vivant. **Gate** : changelog publié à chaque déploiement.
- **Effort** : S (0,5 j/release).

---

## 16. Feuille de route d'exécution (ordre, dépendances, jalons)

| Phase | Axes | Jalons de sortie |
|---|---|---|
| **S0 — Mesures** | G-01→G-04, A5, M1 | Matrice de captures en CI locale, budgets gardés, funnel actif, audit contraste automatisé |
| **S1 — Livraison** | H1→H5, B6, I5 | **Build prod vert** (premier jalon bloquant — rien ne se livre avant) |
| **S2 — Entrée honnête** | F1(gate), A1, A2, A3, K1, K2 | F5 sans pénalité, refus poli sans ban, tâche directe < 60 s |
| **S3 — Responsive all-time** | D1→D5, C1→C3, B1, B4, E1→E4 | Matrice 8 colonnes sans clip, drag borné prouvé |
| **S4 — Accessibilité complète** | F1→F5, B5 | Clavier seul de bout en bout, contrastes ≥4,5 mesurés |
| **S5 — Structure & SaaS** | I1→I4, J1→J6, K3→K5, N1→N4 | Staging déployable, isolation multi-user testée, backups restaurés, support en ligne |

Estimation totale : **S0** 1 sem. • **S1** 2 sem. • **S2** 2 sem. •
**S3** 3 sem. • **S4** 1,5 sem. • **S5** 2–3 sem. (~12 semaines-homme,
dont le monitoring de la matrice à chaque phase).

## 17. Matrice de recette « responsive all-time » (gate unique de sortie)

Chaque ligne doit passer sur **toutes** les colonnes, à chaque phase :

| Contrôle | 320×640 | 390×844 | 768×1024 | 1024×768 | 1280×800 | 1440×900 | 1920×1080 | Zoom 200 % |
|---|---|---|---|---|---|---|---|---|
| Aucun texte fonctionnel < 12px | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Aucun contenu clippé sans fade | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cibles ≥24px (44px primaires/tactile) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Contraste ≥4,5:1 (liste G-04) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Panneau jamais perdable + recentrage visible | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| F5 sans gate ni spectacle bloquant | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Clavier seul : créer une tâche | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Build prod vert + budgets respectés | — | — | — | — | — | — | — | ✓ (une fois) |

## 18. Critères de passage « prototype → SaaS professionnel » (go / no-go)

Le projet ne passe le cap que si **toutes** ces cases sont vertes :

- [ ] Build de production vert en CI, budgets tenus 3 releases de suite.
- [ ] Première tâche < 60 s (test froid, 5 personnes, mobile et desktop).
- [ ] Gate d'âge réelle, refus poli, zéro ban IP, zéro `about:blank`.
- [ ] Matrice §17 verte sur captures versionnées.
- [ ] Conformité : contrastes mesurés, clavier complet, états nommés.
- [ ] Isolation multi-utilisateur prouvée par test automatisé.
- [ ] Sauvegarde restaurée une fois pour de vrai (procédure écrite).
- [ ] Footer légal complet, support joignable, changelog publié.
- [ ] Entonnoir mesuré : les chutes sont connues et en baisse suivie.
- [ ] Zéro fichier orphelin, zéro promesse commerciale non branchée.

## Annexe — Traçabilité axes ↔ constats destructifs

A1:UX-01/FX-06 · A2:FX-02/FX-06 · A3:FX-02 · A4:FX-03 · A5:UX-09/BLIND-09 ·
B1:PX-01/BLIND-09(fond) · B2:TECH-02 · B3:TECH-01 · B4:TECH-05 · B5:A11Y-06/FX-07 ·
B6:TECH-03/PX-02 · C1:PX-19/A11Y-02 · C2:PX-14 · C3:PX-05 ·
D1:RESP-01→06 · D2:PX-05/RESP-01 · D3:PX-18/RESP-02 ·
D4:PX-06/RESP-04→06 · D5:RESP-02/03 ·
E1:FX-04 · E2:FX-04/BLIND-07 · E3:PX-16/FX-04 · E4:FX-03 ·
F1:FX-01/A11Y-01/UX-02 · F2:PX-11/13 · F3:A11Y-02 · F4:A11Y-05 · F5:A11Y-03 ·
G1:PERF-02 · G2:FX-01 · G3:BLIND-04 ·
H1:PERF-01 · H2:PERF-03 · H3:PERF-03 · H4:PERF-04 · H5:PERF-05 ·
I1:FX-05/BLIND-12 · I2:TECH-04 · I3:TECH-06 · I4:tous · I5:BLIND-03/04/05 ·
J1:FX-02 · J2:FX-06 · J3:PERF-01 · J4:BLIND-02 · J5:TECH-06 · J6:A3 ·
K1:FX-01/BLIND-01 · K2:BLIND-02 · K3:BLIND-01 · K4:BLIND-02 · K5:FX-01 ·
L1:UX-07 · L2:UX-06 · L3:UX-08 ·
M1:RESP/PX (tous) · M2:FX-01/UX-03 · M3:tous · M4:tous ·
N1:J5 · N2:BLIND-09 · N3:UX-06 · N4:A3.
