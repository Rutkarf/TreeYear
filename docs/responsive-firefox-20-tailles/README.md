# Responsive unifié desktop — test des tailles Firefox

Règle appliquée partout : **tablette = affichage desktop, mobile = copie du desktop
(même structure fluide)**. Plus aucun layout mobile dédié.

## Changements

- `shell.component.ts` : `app-desktop` rendu à toutes les largeurs (suppression du
  branchement `isMobile` / `app-mobile`, des paliers de marge tablette/mobile de
  l'hôte, et des bords drawer « bottom » mobiles → bords desktop `start`/`end`).
  Classe hôte `ty-shell-ring` ajoutée.
- `app.routes.ts` : `/mobile` redirige vers `/dashboard` (le composant Mobile
  n'est plus routé ; fichiers laissés en place, morts).
- `task-board.component.ts` : CTA première tâche → drawer `start` à toutes les largeurs.
- `styles.css` (mode spatial) :
  - slot nord <768px : `min(94vw, 70rem)` au lieu de la colonne `46vw` (navbar
    desktop pleine largeur fluide) ;
  - <1200px : anneau `app-shell` levé à `z-index:10012 !important` au repos
    (au-dessus d'O.V.N.I. 10010, sous la préface 30000) — sans couloir central
    lisible, la navbar et le shell sw étaient entièrement masqués par les
    panneaux beside. Le lever interactif d'origine passe en
    `setProperty('z-index','31000','important')` (`app.ts`, `bg-shell`) pour
    rester prioritaire ; ≥1200px le comportement desktop est inchangé.
- `bg-shell.component.ts` : chrome nord <1600px en repli propre, marque Fraktur
  `flex:0 0 auto` — plus de marque tronquée en ellipsis (« R… ») de 360 à 1440px ;
  taille de marque réduite <768px.
- `desktop.component.css` : compaction fluide <768px (boutons nav, solde,
  session ; email masqué <480px). Même navbar, même ordre, resserrée.

## Test — les 20 affichages Firefox (et au-delà)

Source de vérité : collection Remote Settings `devtools-devices` de Firefox
(récupérée en direct) — **45 appareils, 21 entrées « featured » affichées par
défaut en base (19 tailles uniques), 35 tailles uniques au catalogue complet**.
Toutes testées, en portrait **et** en paysage (rotation RDM) pour les
mobiles/tablettes : **63 captures** (35 portrait + 29 paysage − 1 doublon 1280×800).

Méthode : Chromium headless piloté en CDP (Playwright), viewport CSS px exact
de chaque taille Firefox, page `/dashboard`, métriques JS + capture PNG.
Critères par taille : `app-desktop` présent, `app-mobile` absent,
`document.scrollWidth == innerWidth` (zéro débordement horizontal page),
marque non tronquée, bouton « Year » atteignable au pointeur (`elementFromPoint`).

Résultat (`report.json` fusionné) :

- **63/63 tailles : affichage desktop, aucun composant mobile, aucun
  débordement horizontal**, aucune erreur JS page.
- Mobiles (360→440px) : navbar 94vw repliée en 2 lignes (marque, 7 boutons,
  solde + session), shell sw visible en bas à gauche.
- Tablettes (712→1032px) : navbar visible et cliquable au-dessus des panneaux
  beside (avant : entièrement masquée).
- Laptops/TV (1280→3840px) : comportement desktop d'origine (anneau sous les
  beside au repos, levé à la première interaction) ; marque entière aussi à
  1280–1440px.
- Drawers testés par clic réel (Year@360, Arena@820, Skuad@1920) : s'ouvrent,
  dans le viewport, au premier plan.
- `/mobile` → redirection `/dashboard` vérifiée.

Limites connues (préexistantes, inchangées) : l'élément décoratif
`.ty-trident-bloom` dépasse de ~6px dans le backdrop en `overflow:hidden`
(aucun scroll page) ; <768px la préface beside est en flux naturel sous le
pli (la page défile une fois, design phone existant) ; à ≥1200px l'anneau
reste sous les beside au repos comme sur desktop.

Firefox natif : le binaire Firefox ESR headless de cette machine ne produit
aucun rendu (échec `RenderCompositorSWGL`/dbus) — les captures viennent donc
de Chromium avec les viewports CSS px exacts de Firefox. Aucun hack moteur
spécifique n'est utilisé ; un coup d'œil au Responsive Design Mode Firefox
(Ctrl+Maj+M) sur quelques tailles suffit à confirmer visuellement.
