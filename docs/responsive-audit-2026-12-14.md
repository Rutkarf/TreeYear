# Audit responsive complet — TreeYear Resurgences ToDoList (2026-12-14)

## Méthode

- **20 viewports DevTools** testés : Galaxy Fold 280×653, Responsive 320×568,
  Galaxy Z Fold 5 344×882, Galaxy S8 360×740, iPhone SE 375×667,
  iPhone 12 Pro 390×844, Moto G Power 411×823, Pixel 7 412×915,
  iPhone XR 414×896, iPhone 14 Pro Max 430×932, Surface Duo 540×720,
  iPad Mini 768×1024, iPad Air 820×1180, Surface Pro 7 912×1368,
  iPad Pro 1024×1366, Nest Hub 1024×600, Nest Hub Max 1280×800,
  Laptop 1366×768, Laptop 1440×900, Desktop 1920×1080.
- Rendu réel Chromium headless piloté en CDP (émulation DPR + mobile),
  build de production servi en local. Routes testées : `/dashboard`,
  `/login`, `/register`, `/confidentialite`, page 404.
- Métriques par affichage : débordement horizontal du document,
  éléments hors viewport, contenus clippés (`scrollWidth > clientWidth`
  sous `overflow:hidden`), cibles tactiles < 44px. + captures visuelles
  par palier (état installé, animations terminées).

## Constat initial (baseline)

| Palier | État |
|---|---|
| ≥1600px | Spatial desktop de référence : OK (hors libellés de chips tronqués en ellipsis sur les chaînes à 9–10 champs, design existant). |
| 1200–1599px | Panneaux beside OK, mais : titre du tableau préface rogné (« GITHUB PR… »), libellés des chaînes OVNI écrasés (« KI… », « CL… »), nav nord largement cachée derrière les panneaux beside au repos (comportement desktop existant : l'anneau se lève à l'interaction). |
| 768–1199px | **Cassé** : cartes beside empilées + anneau fixe en coords `vw` → collisions nav/SHELL sur OVNI et préface, SHELL rogné (« SH… »), boutons hors cadre. |
| <768px | **Cassé** : OVNI et préface en flux relatif mais hôtes `fixed inset:0` → ils se superposent ; nav fixe pleine largeur sur le bandeau OVNI ; SHELL fixe par-dessus le flux ; préface invisible/chevauchée ; aucun scroll de page possible (`overflow:hidden` partout). |
| Toutes tailles | Aucun scroll horizontal de document (grâce à `overflow:hidden` global), mais au prix de contenus clippés invisibles. Inputs OVNI à 15px de haut, boutons de chaînes à 24–28px, poignées de bord à 14px, nav arène clippée (`nowrap` + `max-width:27vw`) sous ~550px. |

Cause racine : le layout spatial est100 % fixe/absolu (anneau + beside
en colonnes latérales). Sous 1200px, les paliers existants empilaient
les panneaux beside sans jamais repositionner l'anneau ni sortir les
hôtes du `fixed inset:0`, et la page ne pouvait pas défiler.

## Correctif (un seul fichier : `apps/frontend/src/styles.css`, en fin de fichier)

**≤1199.98px — colonne scrollable unique**, même contenu, ordre de
lecture adapté : nav nord → SHELL → O.V.N.I. → préface ToDoList →
arène PillzBot (bande 3D `clamp(320px, 48dvh, 560px)`) → Reset Spatial.
La page défile une seule fois ; chaque panneau est pleine largeur,
plat (inclinaison éteinte), sans jamais se chevaucher :

- `html/body/app-root` : `overflow-y:auto`, hauteur auto.
- Anneau (`app-bg-shell` north/sw, y compris slots et mode libre) :
  `position:relative`, pleine largeur, `transform/translate` annulés
  (overrides par slot à spécificité alignée sur les règles de slot).
- Hôtes OVNI/préface : `position:relative` (fin de la superposition
  des `fixed inset:0`) ; tiroir et stage préface en hauteur auto,
  masques de scroll retirés, poignées de bord masquées (sans objet
  en colonne plate).
- Arène : host/conteneur/canvas WebGL en absolu dans la bande ;
  nav arène et HUD désfixés (fini le `nowrap`/`27vw` clippé),
  sticks en absolu dans la bande.
- Pages auth : carte login/register en flux en tête de colonne
  (au lieu du fixed centré qui passait sous l'OVNI) ;
  privacy/404 en hauteur auto (plus de chevauchement des frères).
- Bandeau OVNI ≤479px : titre pleine largeur, actions en 2ᵉ rangée.
- Kanban préface : 1 colonne <768px, 3 colonnes ≥768px.
- Chaînes OVNI : chips en `flex-wrap` bază 6.5rem plafonnée 11rem
  (fin des libellés rognés et de la dernière chip étirée pleine largeur).

**1200–1599.98px** (desktop étroit, géométrie inchangée) : titre du
tableau préface autorisé à passer à la ligne, chips OVNI en wrap
avec ellipsis propre, `code-chip` enveloppant.

**Toutes tailles, pointeur grossier** (`@media (pointer: coarse)`,
n'affecte pas la souris desktop) : poignées d'inclinaison et boutons
de nav arène ≥44px, poignées de bord à 28px de large.

**Cibles tactiles <1200px relevées à 44px** : boutons de nav, marque,
chrome des shells (tilt/inspect), boutons de chaînes (✕/OK, dé,
poubelle, CONFIRMER), chevrons du carrousel, bouton « ENTRER AU
LABORATOIRE », saisie du terminal, inputs des chaînes et de la barre
de recherche (aussi en `font-size:1rem` : plus de zoom auto iOS).

## Résultats après correctif (20/20 viewports × 5 routes mesurés)

- **Aucun débordement horizontal de document** sur les 20 affichages
  et les 5 routes (`scrollWidth == innerWidth` partout).
- <1200px : page scrollable en colonne, zéro superposition
  nav/SHELL/OVNI/préface/arène (vérifié par captures à
  280 / 320 / 375 / 540 / 768 / 820 / 1024×600 et en pleine hauteur
  de colonne à 280 / 375 / 768).
- Cibles <44px sous 1200px : 0 à 2 résiduelles par affichage
  (artefacts de mesure pendant les animations d'entrée,
  `getBoundingClientRect` en phase `staged`).
- 1200–1920px : design spatial desktop inchangé (captures avant/après
  identiques à 1920px) ; titre préface et libellés de chaînes lisibles
  dès 1280px.
- Build de production OK, suite de tests existante : 75/75 verts.

## Résiduel connu (inchangé, hors périmètre responsive)

- ≥1200px au repos : la nav nord et le SHELL restent derrière les
  panneaux beside (ils se lèvent au premier pointeur — comportement
  desktop historique, conservé pour garder le desktop identique).
- Le joystick bot de l'arène suit la projection 3D du PillzBot ;
  au spawn il peut toucher le bord gauche (clippé par le canvas,
  sans débordement de page).
- Décor Trident (`horizon`/`bloom`) plus large que le viewport :
  déjà clippé par `overflow:hidden` du backdrop — aucun impact layout.
- Libellés des chaînes à 9–10 champs tronqués en ellipsis sur très
  grand écran (≥1600px) : design existant, lisible en survol.
