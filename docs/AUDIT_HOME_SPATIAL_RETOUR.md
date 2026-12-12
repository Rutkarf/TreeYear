# Audit complémentaire — retour à la home beside diagonale

> Relevé après les boucles de résilience, sur captures réelles
> (profil persistant : gate passée stockée, retour sur `/`).
> Problème signalé : le rectangle bleu paysage, le bandeau vertical
> central et les panneaux pleine taille mal agencés étaient revenus.

## Diagnostic mesuré (avant correction)

1. **La home beside disparaissait au retour.** La gate persistée
   (`ty.agegate.passed.v2`) rend `age.active()` faux au boot, donc
   `showBeside()` n'était jamais rappelé : l'utilisateur retombait sur
   le dashboard plat plein cadre (colonnes TASKS | AUTH | CHAMPIONSHIP)
   posé sur la scène stairs cyan en pleine intensité.
2. **Double couche quand beside revenait** : le shell routé non masqué
   (contrairement au mode gate qui le masque déjà) transparaissait
   entre et derrière les panneaux inclinés — colonnes pleine taille
   visibles au centre et sous l'OVNI.
3. **Scène cyan plein cadre** hors mode centre : le sol hexagonal
   WebGL saturait le fond du dashboard.

## Corrections appliquées

- **Home par défaut = composition beside décidée** : au boot, hors
  choix explicite, `showBeside()` est rappelé (OVNI bord gauche
  charnière, ToDoList bord droit charnière, biais diagonal 12°/3°
  desktop, couloir central aéré). Le choix « dashboard tâches »
  est persistant (`ty.home.mode.v1='dashboard'`) posé par
  « Passer le labo — mes tâches » et par le bouton Kanban de la
  barre d'accueil ; le bouton « ⌂ Accueil spatial » y retourne.
- **Shell masqué derrière la home beside** : nouvelle règle
  `app-root:has(.ty-preface--beside) app-shell/app-mobile {display:none}`
  (miroir de la règle existante pour l'âge-gate) — la composition
  flotte seule sur le fond global, réaffichée dès que beside tombe.
- **Scène stairs atténuée hors mode centre** :
  `app-root:not(.ty-center-space) .stairs-canvas__webgl {opacity:.38}`
  — fini le paysage cyan plein cadre derrière les écrans plats ;
  la scène garde son intensité en mode spatial central.

## Vérification

- Capture profil persistant 1920×1080 **avant** : dashboard plat
  centrosymétrique sur sol cyan, aucun panneau diagonal.
- Capture **après** : OVNI à gauche en biais (bouton retour + 3
  boutons de coin visibles), ToDoList à droite en biais (boutons de
  coin haut-gauche, « Passer le labo — mes tâches »), centre aéré
  avec les seules étincelles atténuées, aucun rectangle ni colonne.
- Build production vert après corrections.

## Décision — `/dashboard` fond global de l'Accueil spatial

> Désignation utilisateur (capture `/dashboard` en mode centre, 2026-12-12) :
> « Je veux que http://localhost:4200/dashboard soit le background de fond
> sur la zone blanche de Accueil Spatial. »

- À l'initialisation en Accueil spatial (boot par défaut hors choix
  `dashboard`, ou bouton « ⌂ Accueil spatial »), le mode centre est actif
  dès le premier paint : `centerSpace=true` + classe hôte
  `ty-center-space` (`App.setCenterSpace`, source unique du signal+classe).
- La zone blanche (couloir central beside, ~280px entre les panneaux
  inclinés) montre donc l'arène stairs (clip ovale du canvas conservé),
  avec le `/dashboard` routé derrière : panneaux `app-bg-shell` en anneau
  (north/west/ne/east/sw/se/dock). En mode centre, le backdrop Trident
  bascule au blanc `--ty-white` (app.css, `.ty-baltic-backdrop.is-on` :
  masque tombé, void transparent, étoiles à 0.3) — la zone blanche est
  uniforme, seul le sol hexagonal garde son ovale.
- Le shell devient fond inerte : `opacity .68`, `saturate(.8)
  brightness(.82)`, `pointer-events:none`, drawer masqué, et `inert` +
  `aria-hidden` sur l'hôte `app-shell` tant que beside est actif
  (`ShellComponent`) — rien n'est focusable derrière les panneaux.
- `particle-background` (graphe Jarvis) ne s'affiche en beside que centre
  refermé : jamais de cumul avec le fond dashboard. Refermer le centre
  (swap-ground sur l'arène) masque à nouveau le shell routé plat.
- Sorties du fond spatial vers le plat : « ← Accueil · TreeYear Kanban »
  et « Passer le labo — mes tâches » coupent le centre (`ty.home.mode.v1
  ='dashboard'` persiste au boot suivant).

## Pistes restantes levées par cet audit (à traiter ensuite)

- Les halos colorés du jeton/étincelles restent visibles au centre
  (intensité scène) — piste : exclusion latérale des particules
  près des panneaux (AUD-15 du document d'audit).
- Le micro-texte vertical du HUD stairs subsiste en mobile
  (AUD-16) : confinement au mode centre à appliquer dans
  `stairs-canvas.component.*`.
- En tablette paysage, la fiche/Enter du carrousel restent sous la
  coupe du premier viewport (scroll interne annoncé, AUD-05 partiel).
- La décision plans gratuits vs payants (ADR, AUD-11) reste à trancher :
  les cartes « Free » sont toujours affichées.
