# Audit PhD — État actuel TreeYear (post-boucles de résilience)

> **Objet** : tout ce qui **ne fonctionne pas**, n'est **pas optimisé** ou
> peut être **plus intuitif / amélioré** dans le prototype actuel,
> mesuré le 12/12/2026 sur la branche
> `cursor/treeyear-jarvis-chat-conversationnel` (HEAD `aaddce9` + boucles
> résilience committées sur `cursor/treeyear-saas-resurrection-loop`).
> Document compagnon : `RESOLUTION_PHD_CORRECTIONS_TREEYEAR.md` (chaque
> point AUD ci-dessous → correction applicable, adossée aux 63 axes du
> document PhD `PHD_AXES_AMELIORATION_TRANSFORMATION_SAAS_TREEYEAR.md`).
>
> **Méthode** : captures Chromium réel 1920×1080 / 1024×768 / 390×844,
> probe CDP runtime (console, réseau, DOM, cibles, tailles de texte
> calculées), build production réel, suite de tests, inspection du code
> backend/frontend. Sévérité : ☠ MORTEL · 💥 MAJEUR · 🔸 MINEUR.

## Verdict court

Le prototype est **structurally transformé** (build vert, gate honnête,
drag borné, retour partout, 25 tests verts) mais **pas encore professionnel** :
la marge du budget bundle tient à 20 kB, un endpoint de bannissement IP
reste déployé sans usage, 51 boutons visibles font moins de 24px, des textes
de 8,3px subsistent, la tablette écrase le carrousel en un liseré de 30px,
le téléphone clippe encore les deux rangées, et aucune CI ne garde tout cela.

---

## A. Ce qui ne fonctionne pas (bloquant ou dégradé)

| ID | Constat (preuve) |
|---|---|
| **AUD-01 ☠** | **Budget initial à 20 kB de la rupture** : build prod = 2,03 Mo / erreur 2,05 Mo (mesuré, `/tmp/opencode/build2.txt`). La prochaine feature casse le build. 5 warnings CSS > 12 kB (13,55 / 13,47 / 13,41 / 12,77 / 12,13 kB) |
| **AUD-02 ☠** | **Endpoint de ban IP toujours déployé** : `AccessController::ageDecline()` + route `POST /api/access/age-decline` écrivent toujours dans `writable/access-bans.json`, alors que le frontend ne les appelle plus. Un vieux client caché ou un curl peut encore bannir des IP ; la liste de bans existante n'est purgée nulle part |
| **AUD-03 💥** | **51 boutons visibles < 24px de haut** (probe CDP) : les `×`/`OK` des chaînes (~16px) malgré le plancher de police — la hauteur n'a pas suivi |
| **AUD-04 💥** | **Textes calculés de 8,32px à 11,52px toujours présents** dans le DOM visible (probe : `8.32px, 9.28px, 9.92px, 10.4px, 10.88px, 11.52px`) — micro-labels de recherche/chaînes et compaction |
| **AUD-05 💥** | **Tablette 1024×768** : le stage du carrousel est écrasé en un liseré d'environ 30px en bas du panneau OVNI (objets invisibles, chevrons rognés) ; fiche + « Entrer au laboratoire » **sous la coupe** ; côté préface, les plans sont sous le bord bas (`Profile` à peine visible) |
| **AUD-06 💥** | **Téléphone 390×844** : rangée OVNI — la 2ᵉ ligne de chaînes (`FAMILY/GENUS/SPECIES`) est coupée en bas de rangée ; rangée préface — l'en-tête `SIGN IN` est coupé, les plans inaccessibles visuellement ; la pastille « Incoming call » **recouvre le titre** « Choose Your O.V.N.I. » |
| **AUD-07 💥** | **Deux `<h1>`** dans la page (probe) : celui de la préface et le `visually-hidden` du shell — hiérarchie de titre invalide pour les lecteurs d'écran |
| **AUD-08 💥** | **169 éléments focusables** sur l'écran gate concurrent (probe) : tabulation interminable à travers appel + 2 panneaux + arrière-plans |
| **AUD-09 🔸** | 1 échec réseau au chargement (`net::ERR_ABORTED Fetch`, probe) — asset/son annulé non identifié, aucun message utilisateur |
| **AUD-10 💥** | Recherche globale OVNI : valeur tronquée `species, kingdom…` dans le champ (capture 1920) — l'utilisateur ne voit pas ce qu'il a tapé |
| **AUD-11 💥** | **Théâtre commercial inchangé** : 3 plans tous « Free » avec features, bouton « Use demo account » toujours présent, pré-remplissage d'un compte partagé côté client |
| **AUD-12 🔸** | Champs préface sombres sans placeholder, bordure quasi invisible au repos (capture) ; les labels existent (probe : 0 input sans label ✓) mais en micro-texte gris 12px |
| **AUD-13 💥** | **Nom d'appelant `@R4V3army` toujours illisible** sur fond global clair (capture : pâle, contraste ~1:1 hors voile, déjà calculé) |
| **AUD-14 💥** | Stage carrousel : noir plat sur ~70% du panneau, objets < 44px de zone utile, pas d'invitation au geste (capture 1920) |
| **AUD-15 🔸** | Halos colorés du jeton (magenta/cyan) débordent toujours sur les panneaux voisins (capture) |
| **AUD-16 🔸** | Micro-texte vertical du HUD stairs le long du bord gauche en mobile (capture 390, « PILLZ… » doré tourné) — parasite visuel persistant |
| **AUD-17 💥** | **Repos incliné 12°/3° toujours imposé en desktop** : tout le texte des panneaux est perspectivé en permanence (capture), coût de lecture malgré le choix « signature » |
| **AUD-18 💥** | **Jarvis shell-chat indécouvrable** : rien dans l'input du shell n'invite à taper « Jarvis, bilan » ; le cerceau spatial `jarvis` n'a aucun retour visuel au clic (handler ignore silencieusement le nœud) |
| **AUD-19 💥** | **Analytics d'entonnoir local-only** : les événements (`ty.funnel.v1`) ne sont envoyés nulle part (aucun endpoint, aucun écran) — la mesure existe mais personne ne peut la lire |
| **AUD-20 🔸** | **i18n à trois registres** : chaînes OVNI en FR, préface en EN (« Sign in », « Create a space », plans), dashboard en EN (« All / To do / In progress », « Empty » dans le kanban) |
| **AUD-21 🔸** | Colonnes kanban vides : texte nu « Empty » (EN) sans état vide soigné, contrairement aux vues liste/tableau corrigées |
| **AUD-22 💥** | **Aucune CI** : pas de `.github/` — budgets, tests (25) et captures ne sont gardés par rien ; le vert actuel tient à des lancements manuels |
| **AUD-23 🔸** | Cookie de session : `Cookie::$secure=false` + `forceGlobalSecureRequests=false` en `.env` local ; le durcissement prod n'existe qu'en doc, rien ne l'impose en code |
| **AUD-24 💥** | **3 canvases WebGL simultanés** sur l'écran gate (probe) + canvas du jeton injecté : le registre « un renderer à la fois » (G1) n'est pas appliqué |
| **AUD-25 💸** | Routes métier toujours incarnées par le même `ShellComponent` (I1 partiel) : `/treeyear` redirige les anonymes vers `/login` sans explication ; aucun `title` de route |
| **AUD-26 💥** | **Le visuel du faux appel est inchangé** (pastilles téléphone, « Incoming call ») malgré la gate devenue déclarative : le pattern trompeur subsiste à l'écran |
| **AUD-27 🔸** | Bouton « recentrer » perdu si le panneau est poussé à droite au maximum du clamp (bouton à droite du panneau, hors écran ; seule l'issue experte double-clic sur le strip subsiste) |
| **AUD-28 🔸** | Couverture de tests symbolique : **25 tests** pour ~8 000 lignes de zones critiques, zéro E2E, zéro snapshot visuel automatisé |
| **AUD-29 🔸** | Aucun `console.log` (bien) mais aucune télémétrie d'erreurs front non plus : un échec WebGL/API en production est invisible pour l'équipe |
| **AUD-30 🔸** | 3 familles de polices toujours chargées (`index.html` : Orbitron 600/700/800, Roboto 400–700, Fraktur) — l'axe H3 (diète) non appliqué |

## B. Ce qui n'est pas optimisé (preuve chiffrée)

| ID | Constat |
|---|---|
| **AUD-31 💥** | Marge budget initial : **20 kB** (voir AUD-01) ; warnings CSS ×5 entre 12,13 et 13,55 kB — le CSS drawer reste le plus gros poste par composant malgré le découpage |
| **AUD-32 💥** | 3 contextes WebGL + particules au boot (AUD-24) : mémoire GPU et temps de compilation payés dès l'écran gate, avant toute interaction |
| **AUD-33 🔸** | 169 focusables = coût de navigation clavier à chaque ouverture |
| **AUD-34 🔸** | Monolithes inchangés : `stairs-canvas.component.ts` 2532 l., `styles.css` ~1550 l. (la liste `:not(…)` a même grandi d'une exception) |
| **AUD-35 🔸** | Échelle de z-index toujours 2 → 40 000 (pas de tokens) ; les exceptions `pointer-events` subsistent |
| **AUD-36 🔸** | `calc()` du couloir toujours recopiés dans les deux composants (source unique B4 non réalisée) |
| **AUD-37 🔸** | Clés `localStorage` proliférantes non documentées en un endroit (dragtilt ×2, funnel, plan, task-view, drawer history, agegate pass) — purge et versionnage inégaux |

## C. Ce qui n'est pas intuitif (parcours)

| ID | Constat |
|---|---|
| **AUD-38 💥** | Premier écran = un appel téléphonique factice (AUD-26) : la première décision demandée (« décrocher ? ») n'a aucun rapport avec la tâche utilisateur |
| **AUD-39 💥** | Les plans + démo (AUD-11) demandent un engagement fictif avant la valeur |
| **AUD-40 💥** | Le carrousel OVNI ne dit pas comment il se pilote (capture : noir + pastilles) ; le geste de rotation est invisible |
| **AUD-41 🔸** | La commande Jarvis n'existe que pour qui la connaît (AUD-18) |
| **AUD-42 🔸** | Les boutons de coin (tilt/drag/reset) restent des icônes sans libellé visible ; leur sens se lit au survol `title` seulement — inaccessible au tactile |
| **AUD-43 🔸** | Les micro-boutons `×`/`OK` des chaînes n'ont pas de libellé visible (« annuler »/« confirmer » vivent en `aria-label`) |
| **AUD-44 🔸** | Le bouton retour navigateur referme le labo (bien) mais l'utilisateur ne peut pas le deviner : aucun indice « ← » hors du petit bouton du bandeau |
| **AUD-45 🔸** | Sur téléphone, les deux rangées superposées + l'appel par-dessus donnent trois couches concurrentes pour 844px de haut (AUD-06) |

## D. Ce qui fonctionne déjà (à ne pas casser)

- Build production **vert**, **25/25 tests**, console **0 erreur** au chargement,
  **0 input sans label**, **0 image sans alt** (probe CDP).
- Gate : plus de ban, plus de hijack clavier, passage persisté (F5 propre).
- Retour spatial : barre d'accueil, bouton bandeau, popstate, skip-lab.
- Drag borné + reset, tilt plafonné ±75°, charnières aux bords navigateur
  (left=0 / right=1920 mesurés), fond bleu « paysage » supprimé, fond d'appel fondu.
- Backend : hash de mots de passe, rate-limit login en base, isolation
  `user_id` sur tâches/TreeYear, `/api/health` vert, backup exécuté.

## Annexe — sources

Captures 1920/1024/390 du 12/12/2026 (gate, PME fraîches) ; probe CDP
(`canvases=3, dialogs=1, h1=2, boutons<24px=51, min fonts 8.32→12.48px,
focusables=169, inputs sans label=0, images sans alt=0, 1 fetch aborted,
0 console error`) ; build log (`Initial total 2.03 MB`, 5 warnings CSS) ;
`AccessController.php` (ban toujours actif côté API) ; `ng test` (25 verts) ;
absence de `.github/` vérifiée par `ls`.
