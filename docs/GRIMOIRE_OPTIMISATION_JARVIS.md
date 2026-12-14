# Grimoire d'optimisation — Jarvis, OpenCode, graphify, RTK, caveman

> Réponse courte à « peut-on se servir d'OpenCode, graphify, RTK ou caveman
> pour optimiser Jarvis ? » : **oui, les quatre — mais dans la boucle de
> développement, jamais comme dépendances runtime du produit.**
> Le Jarvis livré reste autonome (cerveau local déterministe + TTS navigateur
> + LLM local Ollama optionnel). Ces outils optimisent *la manière dont on
> le code, le teste et le comprend* : moins de tokens, moins d'explorations
> aveugles, des boucles benchmark → patch → test reproductibles.
>
> État vérifié sur cette machine (13/12/2026) : `opencode`, `graphify` et
> `rtk` sont installés ; **caveman ne l'est pas** (aucun binaire/plugin/skill
> trouvé — voir Tome II).

Faits d'ancrage (mesurés, pas promis) :

- Graphe du dépôt construit par graphify (`graphify update .`, extraction AST
  sans LLM) : **2882 nœuds, 5465 arêtes, 213 communautés** dans
  `graphify-out/` (gitignoré, régénérable).
- `StarConquestJarvisService` est le **7e « god node »** du dépôt
  (46 arêtes) — un hub architectural : le toucher a un large rayon d'impact.
- RTK (compteur global local) : **308,1K tokens économisés sur 761,5K
  (40,5 %)** sur 2754 commandes — l'économie de contexte est mesurable, pas théorique.

---

## Tome I — Cartographie (graphify)

Le graphe transforme « où brancher ce changement sans casser le Shell ? » en
requêtes déterministes, au lieu de grep exploratoires répétés à chaque session.

Sorts vérifiés sur ce dépôt (commandes réelles, sorties réelles) :

```bash
graphify update .                       # (re)construit le graphe AST, sans LLM, gratuit
graphify god-nodes --top 8              # hubs : OrganismSelectDrawer, StairsCanvasComponent,
                                        # StarConquestGraph, BgShellComponent, TreeYearService,
                                        # OrganismCarousel, StarConquestJarvisService (#7, 46 arêtes)…
graphify explain "StarConquestJarvisService"   # voisins entrants/sortants, méthodes, fichier:ligne
graphify path "StarConquestJarvisService" "SpatialBus"
                                        # → 2 hops (service --imports--> SpatialBus) : le trajet vocal→Shell
graphify affected "parseJarvisCommand" --depth 2
                                        # qui casse si le parseur change : hear(), parseJarvisCommands(),
                                        # evaluateJarvisBenchmark(), les specs — la liste de vérification
graphify query "comment Jarvis répond dans le Shell" --budget 800
                                        # BFS borné en tokens sur le graphe (réponse + budget maîtrisé)
```

Rituel :

1. Avant tout refactor Jarvis : `graphify update .` (secondes), puis
   `explain` sur le symbole touché et `affected <symbole> --depth 2` →
   la liste des fichiers à relire/tester est la sortie de la commande.
2. Après un gros refactor : `graphify update . --force` si des nœuds
   supprimés persistent dans le graphe.
3. Capitaliser : `graphify save-result --question … --answer … --outcome useful`
   puis `graphify reflect` — les leçons d'optimisation réutilisables
   s'accumulent dans `graphify-out/memory/`.
4. Limites connues ici : extraction SQL absente (driver `tree_sitter_sql`
   non installé), PDF ignorés (`pypdf` absent), 26 % des fichiers du dépôt
   sans extracteur — le graphe couvre le code, pas les assets/docs binaires.
   La couche sémantique (docs) demande `/graphify` avec un backend LLM
   explicite ; l'AST seul suffit pour l'impact analysis.

## Tome II — Compression de contexte (RTK + caveman)

Le coût d'une session OpenCode qui optimise Jarvis est dominé par le
contexte lu (gros composants : stairs, drawer, service Jarvis ~1100 lignes).
RTK et le mode caveman attaquent ce poste, côté *développement* uniquement.

### RTK (installé, plugin OpenCode présent : `~/.config/opencode/plugins/rtk.ts`)

RTK condense la sortie des commandes avant qu'elle n'entre dans le contexte
de l'agent — signal gardé, bruit supprimé, chemin de récupération indiqué
(`rtk bypass <cmd>` si le condensé est inutilisable).

```bash
rtk gain                    # économies mesurées (constatées : 40,5 % ici)
rtk test                    # tests : échecs seulement (au lieu du journal complet)
rtk ng build …              # build Angular en tableau compact
rtk grep / rtk rg …         # ripgrep groupé par fichier, tronqué proprement
rtk err <cmd>               # erreurs/avertissements seulement
rtk discover                # repère les commandes passées non compressées (git log, suites…)
rtk cc-economics            # dépense de tokens agent vs économies RTK
```

Règle d'or RTK : batcher les commandes liées en un seul appel (une passe,
résultat condensé traité comme complet), ne bypasser que sur résultat vide
anormal ou contradiction avec le code de sortie.

### Caveman (non installé ici — principe applicable sans installation)

« Caveman » désigne le mode de réponse ultra-concis des agents de code
(filler, articles et politesses supprimés, fragments techniques) pour
réduire les tokens *générés* de la session — RTK compresse les **entrées**
(sorties d'outils), caveman compresse les **sorties** de l'agent.
Constat local : ni binaire, ni plugin, ni skill caveman trouvés — pour
l'activer : installer le skill/plugin correspondant, ou à défaut donner
l'instruction de session « réponds en mode caveman, fragments techniques,
mais garde les blocs de code et les chemins exacts ».

Deux garde-fous :

- caveman/RTK sont des outils **de session de développement** : jamais dans
  le produit. Les réponses de Jarvis à l'utilisateur restent polies,
  complètes et rédigées (« À votre disposition, monsieur… ») — on n'applique
  ni la compression ni le style caveman aux textes affichés/parlés.
- la compression ne doit jamais porter sur les résultats de mesure
  (benchmark, tests) : pour une décision d'optimisation, la sortie complète
  (`rtk bypass`) fait foi.

## Tome III — La boucle OpenCode (le moteur d'optimisation)

OpenCode n'accélère Jarvis qu'indirectement : c'est l'agent qui fait tourner
la boucle **mesurer → hypothèse → patch minimal → re-mesurer**, avec les
outils des Tomes I/II pour ne pas payer le contexte deux fois.

Rituel par sprint d'optimisation (chaque étape laisse une preuve) :

1. **Cartographier** : `graphify update .` + `affected <symbole>` (Tome I).
2. **Mesurer avant** : lancer la mesure de référence — benchmark parseur
   (`npx ng test --include='…jarvis-benchmark.spec.ts'`), suite Jarvis,
   ou grep/temps de build via `rtk ng` / `rtk test`.
3. **Hypothèse écrite en une phrase** : « X devrait améliorer Y de Z %,
   sans dégrader W » (W = la garde : exactitude benchmark ≥ 90 %, tests verts).
4. **Patch minimal** derrière la mesure : un seul levier à la fois
   (ex. confiance/clarification, chunking TTS, découpage d'une god-class).
5. **Re-mesurer** avec la même commande ; comparer avant/après chiffré.
   Pas de gain mesuré → on revert ou on documente l'échec dans le grimoire.
6. **Mettre à jour le graphe** et consigner la leçon (`graphify save-result`,
   puis ce document).
7. **Clôture** : suite complète + build ; résumer en caveman si la session
   le demande, en français clair pour la livraison.

Prompts types prêts à coller dans OpenCode :

```text
1. « Cartographie Jarvis : graphify explain StarConquestJarvisService,
     affected parseJarvisCommand, puis dis-moi les 5 fichiers à risque. »
2. « Mesure avant/après : lance le benchmark Jarvis, note exactitude et
     latence, puis corrige uniquement <levier> et re-mesure. »
3. « Réfactorise <symbole> en gardant les mêmes sorties publiques ;
     affected avant, suite complète après, zéro changement de comportement. »
4. « Passe la session en mode caveman (fragments techniques, code intact)
     et utilise rtk pour toutes les commandes bruyantes. »
```

Ce qu'OpenCode **n'est pas** pour Jarvis : un moteur d'inférence. L'utiliser
en runtime supposerait un serveur OpenCode + un fournisseur de modèle
derrière — exactement la complexité payante/clé que le LLM local Ollama
évite (cf. `docs/JARVIS_REVIEW_PHD.md` §7). OpenCode optimise le code ;
Ollama fait tourner le modèle.

## Tome IV — Cibles d'optimisation Jarvis (ordre d'attaque)

| # | Cible | Mesure avant/après | Garde-fou |
|---|---|---|---|
| 1 | Exactitude parseur (benchmark) | `evaluateJarvisBenchmark()` : exactitude + F1 par intention | ≥ 90 % et latence < 50 ms en CI |
| 2 | Calibration confiance | Exactitude par tranche de confiance (ECE du doc PhD §2) | Aucune action < 0,45 exécutée |
| 3 | `focus-family` quasi inatteignable | Cas benchmark dédié (aujourd'hui retiré du corpus) | Intention atteignable ou supprimée assumée |
| 4 | Latence LLM local | Temps jusqu'au 1er token Ollama (froid/chaud) sur commande inconnue | Repli local si > seuil ; timeout 30 s borné |
| 5 | TTS longs textes | Nombre de chunks + coupures (test file d'énoncés) | Aucune coupure > 180 car./chunk |
| 6 | Couplage du service (god node #7) | Degré graphify + taille (lignes/《 affected 》) | `affected hear` ne grandit pas sans test |
| 7 | Économie de session dev | `rtk gain` avant/après sprint | Interdiction de bypasser les sorties de mesure |

## Tome V — Interdictions

- Ne jamais dépendre d'OpenCode, graphify, RTK ou caveman **dans le produit**
  (aucun import, aucun service runtime) : ce sont des outils de développement.
- Ne jamais compresser (RTK/caveman) les textes affichés ou parlés à
  l'utilisateur : Jarvis répond en français poli et complet, toujours
  aussi écrit dans le Shell.
- Ne jamais optimiser sans mesure avant/après ni sans le garde-fou de la
  cible (Tome IV) : « plus rapide » non mesuré = non fait.
- Ne jamais régénérer le graphe en écriture aveugle : `graphify-out/` est
  gitignoré et régénérable (`graphify update .`), il ne fait pas foi
  face au code — en cas de doute, le fichier source gagne.

## Annexe — commandes vérifiées sur cette machine

```bash
# Graphe (Tome I)
graphify update .                                  # 2882 nœuds / 5465 arêtes / 213 communautés
graphify god-nodes --top 8                         # Jarvis service : #7 (46 arêtes)
graphify explain "StarConquestJarvisService"
graphify path "StarConquestJarvisService" "SpatialBus"   # 2 hops
graphify affected "parseJarvisCommand" --depth 2
graphify query "comment Jarvis répond dans le Shell" --budget 800

# Contexte (Tome II)
rtk gain        # 308,1K tokens économisés / 761,5K (40,5 %) constatés ici
rtk test        # échecs seulement ; rtk ng (build compact) ; rtk grep/rg ; rtk err ; rtk discover

# Boucle (Tome III) — dans apps/frontend
npx ng test --watch=false --include='src/app/star-conquest/star-conquest-jarvis-benchmark.spec.ts'
npx ng test --watch=false --include='src/app/star-conquest/star-conquest-jarvis.spec.ts'
npx ng test --watch=false && npx ng build --configuration=development
```

Voir aussi : `docs/JARVIS_REVIEW_PHD.md` (benchmark, calibration, STRIDE,
AIPD, LLM local gratuit) — le grimoire outils et la revue PhD se complètent :
celui-ci dit *avec quoi* optimiser, celui-là dit *quoi* optimiser et comment
le prouver.
