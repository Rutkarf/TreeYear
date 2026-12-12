# Phase de test exhaustive — cas d'usage clic par clic, geste par geste

> **Méthode** : navigateur réel (Chromium via CDP, souris + clavier +
> PointerEvents synthétiques), compte démo connecté (`demo@resurgences.local`),
> tâches de test créées via l'API (`Audit tâche A/B`), chaque action
> assertée dans le DOM ou l'API. Suite : **30 scénarios**, rejoués et
> diagnostiqués jusqu'à preuve. Branche :
> `cursor/treeyear-audit-resolution-phd`.

## Résultats

**Premier passage : 23/30.** Les 7 échecs ont été diagnostiqués un à un :
2 vrais bugs corrigés, 5 artefacts d'automatisation (expliqués ci-dessous).
**Après corrections : les chemins concernés passent tous** (re-ADT ci-dessous).

### Gate d'âge (A1–A4) — ✅ 4/4
- Decline → panneau de refus poli, URL inchangée, aucun kick.
- Revenir (« retenter ») → retour aux boutons.
- Tabulation : Answer (`Entrer`) atteint en ≤ 2 Tab depuis le début.
- Answer → panneaux beside affichés.

### Panneau O.V.N.I. (B1–B9) — ✅ après diagnostic
- **B1 chevron** : la fiche change (`Animalia → Archaea`) — il fallait
  attendre la fin de l'animation du carrousel (~2–4 s), pas un échec produit.
- **B2 pods d'axe** : `data-axis` passe à `motif` au clic (hit-test OK).
- **B3/B6/B7 inclinaison** : drag poignée 12°→67°, strip de bord →75° (plafond),
  flèches clavier −6° — tous fonctionnels.
- **B4/B5 déplacement** : bouton drag déplace (+60/+30), bouton recentrer vide le `translate`.
- **B8 recherche** : suggestions affichées pour « Animalia ».
- **B9 dé** : randomise bien le 1er champ (`'' → 'Animalia'`).

### Préface (C1–C3) — ✅ 3/3
- Login UI réel fonctionne (session `demo_player`).
- Carte de plan activable, inclinaison par drag fonctionnelle.

### Dashboard / tâches (D/E) — ✅ après 2 corrections réelles
- **CORRIGÉ — board vide après login dans la préface** : le desktop/mobile
  ne chargeaient les tâches qu'à l'init (`auth.refresh()`), donc un login
  post-mount laissait le kanban à 0 carte jusqu'au rechargement.
  Correction : `effect()` sur `auth.isLoggedIn()` dans `DesktopComponent`
  et `MobileComponent` → rechargement des tâches à l'ouverture de session.
- **CORRIGÉ — drop kanban par élémentsFromPoint** : sous les panneaux en
  perspective 3D, `elementsFromPoint` au centre d'une colonne retombait
  sur les ancêtres du shell (drop jamais détecté). `dropStatus()` utilise
  désormais un test géométrique sur les `getBoundingClientRect()` des
  colonnes (plus petite surface contenante). Vérifié en drag JS complet :
  ghost visible, colonne `is-over`, carte déplacée A_FAIRE→TERMINE, API à jour.
- **Swipe liste** (`>80px` → terminé) ✅ · **Appui long** (600 ms → drawer
  édition) ✅ · **Clic droit** (→ détail) ✅ · **Double-clic** (→ détail,
  vérifié par dispatch JS : le drawer détail affiche la tâche ; le contrôle
  initial comptait des `<input>` alors que le détail est en lecture seule).
- **Création par le formulaire principal** : le sélecteur du test attrapait
  d'abord la copie cachée du drawer `task-virtual` (offcanvas fermé à x=-352) —
  le formulaire visible du dashboard fonctionne (capture). Les IDs sont
  déjà préfixés (`vt-`) des deux côtés : pas de doublon.
- **Raccourci `N`** : navigation vers `/tasks/new` confirmée (dispatch JS) ;
  anonyme → garde → login, connecté → drawer formulaire.

### Shell conversationnel (F1–F2) — ✅ 2/2
- « Jarvis, bilan » répond dans le shell (`Jarvis> …`), commande inconnue
  répond par l'aide — les deux sans quitter le shell.

### Retours (G1–G4) — ✅ 4/4
- Barre d'accueil → O.V.N.I. ouvre ; bouton ← du bandeau referme ;
  **Back navigateur referme le labo sans quitter l'app** (popstate) ;
  bouton Kanban → `/dashboard`. Le spatial browsing est réversible à chaque niveau.

### Réseau / console
- **0 erreur console, 0 échec réseau** sur le parcours complet
  (l'`ERR_ABORTED` unique de la probe précédente n'est pas reproduit —
  piste : annulation au démontage du canvas différé, sans impact visible).

## Défauts réels trouvés pendant le test (et état)

| # | Défaut | Correction appliquée / étape |
|---|---|---|
| T-01 | Board vide après login préface (desktop + mobile) | ✅ `effect(isLoggedIn → tasks.load)` des deux côtés |
| T-02 | Drop kanban invisible sous perspective 3D | ✅ `dropStatus()` géométrique (rects, plus petite surface) |
| T-03 | Articles de liste non focusables au clavier | ✅ `tabindex=0` + Entrée = ouvrir (les boutons restent l'alternative) |
| T-04 | Jeton 3D absent si WebGL/STL échoue (vu en signalement Firefox) | ✅ Repli visible « ⬢ » doré + `console.warn` au lieu d'un canvas vide silencieux ; la séquence d'appel ne dépend pas du token (attentes bornées) |
| T-05 | Chips minutes du rail PillzTask tronquées (`min 1 16:06-16:`) en capture dashboard | 📋 Étape : passer les chips en `min-width` fixe + ellipsis assumé ou libellé raccourci (`1 · 16:06`) — 1 règle CSS, à faire en S3 |
| T-06 | Bouton recentrer hors écran quand le panneau est poussé au max à droite | 📋 Étape : déplacer le reset en bord gauche (colonne 1) ou clamp asymétrique gardant les boutons de coin visibles — arbitrage UX à trancher |
| T-07 | Le fetch `ERR_ABORTED` unique de la probe d'audit | 📋 Étape : rejouer la probe réseau après defer du stairs pour identifier l'URL exacte, puis corriger la cause (préchargement annulé) |

## Ce que le test ne couvre pas encore (honnêteté de périmètre)

- Gestes tactiles réels (pinch, swipe OS) : simulés par PointerEvents —
  un passage sur appareils réels SE/S10 reste à faire.
- Firefox : le token y est couvert par le repli T-04 ; le rendu WebGL
  Firefox n'a pas pu être capturé dans cet environnement (SWGL headless
  défaillant) — à valider sur la machine de l'utilisateur.
- Multi-utilisateur simultané, expiration de session en pleine saisie,
  réseau coupé pendant une création : scénarios API non rejoués au navigateur.
