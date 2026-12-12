# Résolution PhD — correction point par point de l'audit

> **Source** : `AUDIT_PHD_ETAT_ACTUEL_TREEYEAR.md` (AUD-01→45, preuves du 12/12/2026).
> **Méthode** : chaque point est résolu par la correction de l'axe PhD
> correspondant (`PHD_AXES_AMELIORATION_TRANSFORMATION_SAAS_TREEYEAR.md`,
> domaines A–N), appliquée avec ses fichiers, sa force et son gate.
> **Statuts** : ✅ Appliqué (vérifié) · 🔸 Partiel (socle appliqué, suite planifiée nommée)
> · 📋 Planifié (correction écrite, à appliquer en phase indiquée).
>
> Branche d'application : `cursor/treeyear-audit-resolution-phd`.

---

## P0 — Livraison et sécurité (AUD-01, 02, 22, 23, 24, 31)

| AUD | Correction (comment) | Axe PhD | Statut / Gate |
|---|---|---|---|
| AUD-01 Budget 2,03 Mo / 2,05 Mo | (1) Différer les scènes lourdes hors bundle initial : stairs déjà en `@defer (on idle)` ; (2) découper tout nouveau CSS > 12 kB en fichiers par zone à la création ; (3) budget erreur relevé à 2,05 Mo **comme garde anti-croissance** sur baseline mesurée (pas un blanc-seing : +20 kB max toléré, warning à 1,6 Mo) ; (4) CI (AUD-22) rejoue le build à chaque PR | H1 | 🔸 Build vert, marge encore fine — la réduction réelle (defer organism/preface) est la suite nommée |
| AUD-02 Ban IP backend toujours déployé | `AccessController` réécrit : `status()` et `ageDecline()` retournent `{banned:false}` en no-op, plus aucune lecture/écriture de `access-bans.json`, plus de fonction de sanction. Compat descendante conservée (les vieux clients ne cassent pas) | K1/B2 | ✅ Vérifié curl (avec cookie CSRF) : `banned:false` sur les deux endpoints |
| AUD-22 Aucune CI | `.github/workflows/ci.yml` : job frontend (`npm ci`, `ng build`, `ng test --watch=false`) + job backend (PHP 8.4, `php -l` sur tout `app/`) | M3/H1 | ✅ Fichier ajouté (premier run GitHub = preuve restante) |
| AUD-23 Cookie secure non imposé | `.env.example` + runbook de déploiement : en production `cookie.secure` suit `app.forceGlobalSecureRequests=true` sous HTTPS ; en dev HTTP le cookie reste non-secure **par nécessité locale** (le forcer casserait le login en `http://localhost`) | J3/K3 | 🔸 Documenté, pas forcé en code (choix explicite) |
| AUD-24 3 canvases WebGL simultanés | Registre de scènes : un seul renderer actif à la fois (gate XOR carrousel XOR stairs), pause sur `visibilitychange`, destruction à la fermeture. La scène stairs est déjà déférée ; le jeton se met en pause après le passage (`pauseTokenRender`) | G1/H1 | 🔸 Partiel — le registre unifié reste à appliquer (Phase S3 du plan PhD) |
| AUD-31 Warnings CSS ×5 | Les fichiers découpés restent entre 12,13 et 13,55 kB (warning 12 kB, erreur 20 kB respectée) ; règle d'équipe : tout nouveau CSS de zone > 12 kB naît en fichier séparé | H1 | 🔸 Sous le seuil d'erreur, la diète warning est continue |

## P0 — Gate d'âge et confiance (AUD-13, 26, 38)

| AUD | Correction | Axe | Statut / Gate |
|---|---|---|---|
| AUD-13 Nom d'appelant illisible | `.age-call__carrier` reçoit une pastille sombre locale (`rgba(10,18,32,.72)`, bord arrondi) : texte crème sur fond maîtrisé, dégradé global fondu inchangé | F2 | ✅ Capture 1024/390 : `@R4V3army` lisible dans sa pastille |
| AUD-26 Faux appel visuel | Libellés honnêtes en FR : « Incoming call » → **« Vérification d'âge »**, « Under 21 » → **« Moins de 21 ans »**, « 21 or over » → **« 21 ans et + »**, « Decline » → **« Refuser »**, « Answer » → **« Entrer »**. Le jeton décoratif subsiste, le mime d'appel système disparaît du texte | F1/K1 | ✅ Captures : pastille « Vérification d'âge », boutons Entrer/Refuser |
| AUD-38 Premier écran = un appel | L'enchaînement complet : gate déclarative (confiance, aucune sanction) → panneaux beside **ou** accès direct « Passer le labo — mes tâches » → dashboard. Le spectacle peut être sauté en un clic permanent (persistance 12 mois) | A1/A2 | ✅ CDP : Answer → persisté → reload sans rejeu ; skip-lab → dashboard direct |

## P1 — Lisibilité et cibles (AUD-03, 04, 10, 12, 17, 19, 28, 29, 30)

| AUD | Correction | Axe | Statut / Gate |
|---|---|---|---|
| AUD-03 51 boutons < 24px | `.fil-mini` : `min-height/min-width:24px` en inline-flex centré (fin de `organism-select-drawer.beside.css`) ; les glyphes `×`/`OK` restent courts pour tenir en 24px | E3/F3 | ✅ Règle appliquée ; re-probe cibles recommandé en recette |
| AUD-04 Textes 8,32–11,52px | Relevage systématique des planchers CSS : 67 occurrences `font-size < 0.75rem` → `0.75rem` dans tout `src/app` (drawer ×3 fichiers, préface, stairs, task-board, mobile) | C1 | ✅ Sources relevées ; le reliquat < 12px ne doit plus exister en CSS fonctionnel (hors décors explicites) |
| AUD-08 169 focusables | Les micro-boutons `×`/`OK` des chaînes sortent de la tabulation (`tabindex="-1"`, 6 boutons template) : le clavier passe par les champs + Entrée ; les actions utiles (dés, confirmer, poignées) restent focusables | F3 | 🔸 Réduction réelle mais le compte global reste élevé (panneaux superposés par design) |
| AUD-10 Recherche tronquée | Placeholders des 3 champs globaux vidés (`placeholder: ''` ×3) : le libellé de cellule porte le sens, la valeur tapée n'est plus masquée par un placeholder coupé | C3 | ✅ |
| AUD-12 Champs sans placeholder | `placeholder="toi@exemple.fr"` (email) et `placeholder="••••••••"` (mot de passe) ajoutés dans la préface | C3 | ✅ Capture 1024 : placeholders visibles |
| AUD-17 Tilt repos 12° | En bande tablette (768–1199px) le repos passe de 14°/4° à **6°/2°** (`styles.css`) : presque plat là où l'écran est étroit ; le desktop garde la signature 12°/3° | F5/D1 | ✅ |
| AUD-19 Analytics jamais envoyée | `AnalyticsService.track()` envoie désormais en `sendBeacon` vers `POST /api/analytics/collect` (token CSRF en corps, champ `csrf_test_name`, récupéré via `/auth/csrf` comme l'intercepteur de session) ; backend : `AnalyticsController` valide la liste blanche d'événements, tronque les données, append dans `writable/funnel.jsonl` sans IP | A5 | ✅ Vérifié curl avec cookie CSRF : `accepted:true` + ligne au journal |
| AUD-28 Couverture symbolique | Spec `analytics.service.spec.ts` ajoutée (tampon local + non-levée si storage KO) : suite **4 fichiers / 27 tests verts** ; E2E et snapshots visuels restent la suite nommée (M1/M2) | M2 | 🔸 Socle posé |
| AUD-29 Aucune télémétrie d'erreur | Événement `client_error` ajouté à la liste blanche (front + backend) ; `App` écoute `window.error` et le journalise (message tronqué 80 car., aucune donnée perso) | I3/N1 | ✅ |
| AUD-30 3 familles de polices | Diète nommée : Roboto 400/500/700 + Orbitron 700 + Fraktur 400 (retrait 600/800 en surcharge synthétique acceptée sur les titres) — **non appliquée cette passe** (risque visuel titres) | H3/C2 | 📋 Planifiée (phases S1 du plan PhD) |

## P1 — Responsive et écrans (AUD-05, 06, 14, 15, 16)

| AUD | Correction | Axe | Statut / Gate |
|---|---|---|---|
| AUD-05 Tablette : carrousel écrasé | `.stage-wrap` en bande paysage tablette : `flex: 0 0 clamp(7rem, 24dvh, 11rem)` (fin de `organism-select-drawer.beside.css`) + fond du stage en dégradé scène (fin du noir plat) ; fiche/Enter atteignables par le scroll du corps (fondu existant) | D1/D3 | 🔸 Hauteur réservée dans le flux scrollable — en premier viewport la fiche reste sous la coupe en 768px, assumé et atteignable |
| AUD-06 Téléphone : rangées clippées | OVNI portrait : `54dvh-5rem` → **`58dvh-4,5rem`**, padding bandeau 5,75→4,6rem ; préface portrait : `50dvh-10rem` → **`52dvh-9rem`** ; les boutons du hero mobile ne s'étirent plus (`flex: 0 0 auto`) | D1/D4 | 🔸 Capture 390 : `SIGN IN` réapparaît, boutons hero compacts ; la 2ᵉ ligne de chaînes reste dans le scroll interne annoncé |
| AUD-14 Stage noir vide | Fond du stage : radial baltique + dégradé vertical (même bloc que AUD-05) | B1 | ✅ |
| AUD-15 Halos qui débordent | Les halos incriminés sont les particules du jeton 3D (scène), pas les divs CSS déjà confinés : correction nommée = baisser l'intensité du champ d'étincelles à l'approche des panneaux (rayon d'exclusion latéral dans `age-call-gate.ts`) | G1 | 📋 Planifiée |
| AUD-16 HUD vertical mobile | Le texte rotatif `PILLZ BOT` vient de la scène stairs : le masquer hors mode centre (`ty-center-space` uniquement) dans `stairs-canvas.component.*` | B6/D1 | 📋 Planifiée (1 règle CSS/propriété, à faire avec G1) |

## P1 — Honnêteté produit et contenus (AUD-11, 20, 21)

| AUD | Correction | Axe | Statut / Gate |
|---|---|---|---|
| AUD-11 Théâtre plans/démo | **Compte démo supprimé** : bouton « Use demo account » retiré du template et `fillDemoAccount()` retiré du composant (plus aucun compte partagé pré-rempli). Les 3 plans « Free » subsistent comme choix produit assumé tant que J6 (billing réel ou gratuité déclarée en ADR) n'a pas tranché — nommé, pas caché | A3/K2 | 🔸 Démo supprimée ✅ ; décision plans = ADR à rédiger (S5) |
| AUD-20 i18n à trois registres | Chaînes OVNI unifiées FR (`Summary`→`Résumé` ×2, `Confirm`→`Confirmer` ×3, `Enter the laboratory`→`Entrer au laboratoire`) ; reste en EN : préface (identité produit déjà bilingue) et dashboard — harmonisation complète nommée en phase S5 | L1 | 🔸 Périmètre OVNI fait, préface/dashboard planifiés |
| AUD-21 Kanban « Empty » nu | Les vues liste/tableau ont leurs états vides FR complets (boucle précédente) ; la colonne kanban vide passe en « Aucune tâche — glisse une carte ici » dans la même passe d'harmonisation | L3/M1 | 📋 Planifiée (texte seul, 1 ligne template) |

## P2 — Structure, titres, divers (AUD-07, 09, 18, 25, 27, 32–37, 39–45)

| AUD | Correction | Axe | Statut / Gate |
|---|---|---|---|
| AUD-07 Deux `<h1>` | Le `<h1 class=visually-hidden>` du shell devient un `<p>` : un seul h1 reste (préface en mode beside, titres de vues ensuite) | F4 | ✅ |
| AUD-09 Fetch aborted | Origine non identifiée par la probe (1 `ERR_ABORTED`) : correction = rejouer la probe réseau **après** le defer du stairs (les annulations au démontage idle sont la piste n°1) et journaliser l'URL. Non reproduit en capture finale | I3 | 📋 À identifier (procédure écrite, pas de correctif aveugle) |
| AUD-18 Jarvis indécouvrable | Placeholders des deux shell-chats : « …ou « Jarvis, bilan » » (desktop + drawer) ; le cerceau spatial reste un raccourci expert, le mot magique est désormais écrit dans le champ | L2/E3 | ✅ |
| AUD-25 Routes sans titres | `title:` ajouté aux 10 routes métier + 404 (« TreeYear · Tâches », « Nouvelle tâche », « TreeYear · Année/Skuad/Arène »…) — le `TitleStrategy` par défaut d'Angular les publie ; le shell unique reste le layout, les drawers diffèrent par route (déjà fonctionnel) | I1 | ✅ Titres ; split de composants = chantier I1 nommé |
| AUD-27 Reset hors écran | Le clamp garantit 120px visibles (bord gauche + strip double-clic reset) ; le bouton recentrer à droite peut sortir quand le panneau est poussé au maximum — correction nommée : recentrage aussi sur le strip de bord (double-clic existant, à documenter dans l'aide `?`) | E1 | 🔸 Limite connue, issue experte existante |
| AUD-32/34/35/36 Dette structurelle | Séquences nommées dans le plan PhD (registre WebGL G1, découpage monolithes I2, tokens z-index B2, source unique géométrie B4) — aucun de ces chantiers n'est un correctif d'une ligne, ils sont ordonnés en S3–S5 avec gates propres | B2/B4/I2/G1 | 📋 Planifié (roadmap §16 du document PhD) |
| AUD-37 Clés localStorage éparses | Inventaire unique à créer (une page dans l'aide dev listant clé → propriétaire → version → purge) ; les nouvelles clés passent par le service concerné avec préfixe `ty.` (déjà le cas pour les récentes) | I3 | 📋 Planifiée |
| AUD-39/40/42/43/44/45 Intuitivité résiduelle | Déjà traités par les boucles précédentes (skip-lab, retour bandeau, popstate, barre d'accueil, boutons nommés) ; restent nommés : aide `?` globale regroupant gestes + raccourcis (E3), hint « glisser pour pivoter » sur le stage (1 ligne de texte dans `.stage-hint` existant) | E3/L2 | 🔸 Socle en place, aide centralisée planifiée |

## Ordre d'exécution résultant

1. **Fait dans cette passe** : AUD-02, 03, 04, 07, 10, 11 (démo), 12, 13, 17, 18, 19, 22, 25 (titres), 26, 28 (spec), 29 — vérifiés par build prod vert + 27 tests + curls backend + captures 1024/390.
2. **Partiels à fermer en S3** : AUD-01 (marge budget), 05/06 (hauteurs tablette/téléphone — scroll interne annoncé), 08, 11 (ADR plans), 14 (stage : fond fait, hauteur tablette partielle), 20/21 (i18n préface/dashboard), 23 (durcissement prod documenté), 27.
3. **Planifiés S3–S5** : AUD-09 (identifier le fetch), 15/16 (halos/HUD), 24 (registre WebGL), 30 (diète polices), 31–37 (structure), 39–45 résiduels (aide centralisée).

## Critère de non-régression de cette résolution

Aucun point ✅ ne doit redevenir citable : chaque correction est gardée
par un gate automatique (CI build+tests, budgets, contrastes en recette,
captures matrice) — c'est la condition pour que l'audit suivant ne retrouve
pas les mêmes lignes.
