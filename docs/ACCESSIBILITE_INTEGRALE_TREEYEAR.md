# Accessibilité intégrale — TreeYear

> Règle produit : **tout élément interactif porte un nom accessible
> (aria-label ou texte visible) et, s'il est icône-only, une infobulle
> au survol (`title`) ; tout déplacement/panneau est opérable au tactile,
> au clavier (Tab + flèches) et à la souris.**
> Vérifié par probe CDP le 12/12/2026 (gate + dashboard).

## Résultats mesurés

| Contrôle | Avant | Après |
|---|---|---|
| Éléments interactifs sans nom accessible (résolution label-for incluse) | 5 inputs apparents | **0** |
| Boutons icônes sans infobulle (`title`) | 53 (Voir/Modifier/Supprimer × vues, fermetures) | **0 sur les icônes** (voir ci-dessous) |
| Grip de panneau déplaçable au clavier | inaccessible (span décoratif) | ✅ focusable, flèches (±8px, Maj ±24px), vérifié +24px mesurés |
| Jeton R4V3 au clavier | souris uniquement | ✅ `tabindex=0`, Entrée = Jarvis, ←/→ = rotation (capture avant/après différente) |
| Canvas O.V.N.I. au clavier | souris uniquement | ✅ `tabindex=0`, ←/→ = précédent/suivant (fiche vérifiée) |
| Cibles tactiles | 16–24px (micro-boutons) | ✅ `@media (pointer: coarse)` : boutons/champs/liens ≥ 44px |
| Joysticks spatiaux | — | ✅ déjà clavier via le consommateur stairs (flèches, `setKnobVisual`) |

## Convention d'étiquetage appliquée partout

1. **Bouton avec texte visible** : le nom accessible est le texte
   (WCAG *label in name*) — pas d'`aria-label` redondant qui divergerait.
2. **Bouton icône-only** (SVG/glyphe) : `aria-label` explicite **et**
   `title` (infobulle au survol) — Voir/Modifier/Supprimer des tâches
   (FR, avec le titre de la tâche), fermetures, poignées tilt/drag/reset,
   chevrons, dés, corbeilles, joystick, cerceau/jeton.
3. **Champ de saisie** : `<label for>` associé (vérifié : 0 input sans label),
   placeholders en plus (exemples), jamais à la place du label.
4. **Canvas** : `aria-label` décrivant l'usage + les touches
   (« flèches gauche et droite… »), focalisable (`tabindex=0`).

## Carte clavier complète

| Contexte | Tab | Flèches | Entrée/Espace | Échap |
|---|---|---|---|---|
| Gate d'âge | boutons Refuser/Entrer (2 Tab) | — | natif | natif (aucun détournement) |
| Jeton R4V3 | focalisable | ←/→ tournent le jeton | active Jarvis | — |
| Panneaux beside (drag/tilt) | poignées + boutons de coin | sur poignée : inclinaison/déplacement borné | natif | referme via retour navigateur |
| Canvas O.V.N.I. | focalisable | ←/→ élément précédent/suivant | — | — |
| Chaînes O.V.N.I. | champs + suggestions navigation native | curseur texte | Entrée = commit suggestion | — |
| Dashboard bg-shells | grip focalisable | flèches déplacent le panneau (spatial ou grille), Maj = rapide | boutons natifs | — |
| Tâches (liste) | articles focalisables | — | Entrée = ouvrir le détail | vide la sélection |
| Tâches (kanban) | cartes focalisables | ←/→ changent de colonne | — | — |
| Joysticks spatiaux | conteneurs labellés | flèches/WASD côté consommateur stairs | — | — |
| Raccourci global | — | — | **`N`** = nouvelle tâche (hors champs) | — |

## Tactile intégral

- `@media (pointer: coarse)` : **tous** boutons/champs/liens ≥ 44px de haut.
- Gestes doublés d'un bouton visible partout : swipe tâche = bouton
  terminer (badge), appui long = bouton modifier, clic droit = bouton voir,
  drag panneau = boutons de coin + flèches, retour = bouton ← + geste retour navigateur.
- Aucun geste hover-only : tout ce qui s'active au survol existe aussi en clic/tap.

## Limites assumées (documentées, pas cachées)

- **Ordre de tabulation long** sur la home beside (panneaux superposés,
  ~120–170 éléments selon l'état) : la physique beside est par nature
  dense ; la réduction passe par `inert` sur les états fermés (déjà en
  place sur le tiroir) et le mode dashboard direct.
- **Infobulles `title`** : natives navigateur (délai ~1 s, non stylées) —
  les textes longs passent par les `aria-label`/l'aide, pas par `title`.
- **Switch-control / regard** : hors périmètre web actuel ; le chemin
  clavier Tab+flèches+Entrée couvre les technologies d'assistance standard.
- **Canvas WebGL** : l'alternative clavier existe (flèches canvas,
  joysticks clavier du consommateur) ; le contenu 3D reste décrit par
  les fiches texte adjacentes lues par les lecteurs d'écran.

## Gates de recette

- Probe CDP « nom accessible » : **0 élément sans nom** (gate + dashboard).
- Probe boutons icônes : tous avec `aria-label` **et** `title`.
- Parcours clavier mesurés : grip +24px/3 flèches, jeton pivot (capture
  différente), canvas fiche changée, `N` → route tâche, sélection vidée par Échap.
- Build production vert + suite de tests verte à chaque livraison.
