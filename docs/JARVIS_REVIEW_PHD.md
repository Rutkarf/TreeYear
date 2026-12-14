# Jarvis TreeYear — revue PhD : évaluation, calibration, sûreté, RGPD

Jarvis est un assistant **parole seule** (aucune reconnaissance vocale) :
l'utilisateur tape ses commandes dans le Shell Merise, Jarvis répond à voix
haute (`speechSynthesis`) **et** par écrit dans le Shell (via `SpatialBus`).
Ce document décrit le protocole d'évaluation reproductible, la politique
d'incertitude, le modèle de menace et l'analyse d'impact (AIPD) du système
tel qu'implémenté. Les études humaines (SUS/NASA-TLX, longitudinale) sont
**décrites mais non exécutées** dans ce dépôt : aucun résultat utilisateur
n'est affirmé ici.

## 1. Benchmark reproductible (axe PhD 1)

- Corpus annoté FR/EN versionné : `star-conquest-jarvis-benchmark.ts`
  (`JARVIS_BENCHMARK_CORPUS`, intentions TreeYear + galaxie, contexte app
  fixe `JARVIS_BENCHMARK_APP`).
- Métriques : exactitude globale, précision/rappel/F1 **par intention**,
  latence moyenne du parseur local (budget : < 50 ms/commande, mesuré en
  test — le parseur local réel est très en dessous).
- Garde-fou CI : `star-conquest-jarvis-benchmark.spec.ts` exige ≥ 90 %
  d'exactitude et journalise le rapport complet.
- Ablation prévue : même corpus contre (a) parseur local seul,
  (b) LLM seul (proxy `POST /api/jarvis/llm`), (c) hybride actuel
  (local d'abord, LLM en fallback `unknown`). Protocole : mêmes entrées,
  température 0,3 côté proxy, timeout client 45 s (chaîne de moteurs),
  échec LLM = repli local compté
  comme réponse locale (pas comme erreur).
- Étude utilisateur (protocole, non exécutée) : tâches scriptées
  (bilan, création guidée, goto bloc, claim confirmé), mesures SUS +
  NASA-TLX + taux d'erreur de confirmation, contre-condition Shell sans
  Jarvis. Critères de recrutement et plan d'analyse à pré-enregistrer
  avant collecte.

## 2. Incertitude calibrée (axe PhD 2)

- Chaque résultat du parseur porte `confidence` (heuristique par type
  d'intention, `DEFAULT_CONFIDENCE` dans `star-conquest-jarvis.ts`) et
  `ambiguous` (candidates ex æquo au scoring par tokens).
- Politique du service (`hear`) : intention actionnable (complete, claim,
  create-task, goto) **interdite sous 0,45** de confiance (reformulation
  demandée) ; ambiguïté ex æquo → clarification explicite avec options
  numérotées, exécution seulement après choix tapé.
- Calibration (ECE) : à mesurer sur le corpus étendu annoté par des
  juges humains — comparer confiance prédite vs exactitude observée par
  tranche. Le corpus de benchmark sert de première tranche reproductible.

## 3. Grounding et dialogue (axes PhD 3/4)

- État de scène exposé au parseur via `JarvisAppContext` : slot courant,
  slot exact de l'OVNI (`SpatialBus.ovniSlot`, publié par stairs à chaque
  changement de case), tâches, solde, claims. « Bloc suivant/précédent »
  se résout sur ce slot, « à 14h05 » se convertit en index de slot.
- Dialogue state tracking : dialogue en cours typé (`pendingDialog`) —
  confirmation (action + résumé), création guidée par slots
  (titre → statut → priorité → échéance, réparation par reformulation de
  la question du champ manquant), clarification de quête. Annulation par
  « non/annule » à chaque étape (sauf « non » = aucune date en étape
  échéance). Propriété clé : **aucune action sensible ne s'exécute sans
  un « oui » explicite postérieur à son résumé**.

## 4. Modèle de menace (axe PhD 7, STRIDE abrégé)

| Menace | Surface | Mitigation en place |
|---|---|---|
| Usurpation / abus | Proxy LLM (accès libre sans compte) | Rate-limit IP (10/min) + global (25/min) dans le contrôleur ; clé uniquement en variable d'environnement serveur ; contexte whitelisté minimisé |
| Injection de prompt | Texte tapé envoyé au LLM | Contexte whitelisté minimisé (compteurs/horaires), message tronqué (1000 car.), réponse tronquée (2000), température basse, aucune action d'app exécutable par le LLM (réponse texte seule) |
| Élévation de privilèges | Actions Jarvis (claim, création) | Confirmation tapée obligatoire ; claim/création via les services existants authentifiés ; allowlist d'intentions dans le parseur déterministe |
| Divulgation | Contexte LLM, historique | Aucun titre de tâche, pseudo ou historique envoyé ; historique borné (50 tours) en mémoire seule, jamais persisté ; télémétrie analytics limitée à {intent, confidence} |
| Déni de service | Boucle LLM, TTS | Timeouts par tentative (12–20 s proxy, 45 s client), rate-limit proxy, cooldown proactif 30 s, réponses courtes du cerveau local |
| Répudiation | Actions sensibles | Confirmation explicite avant exécution ; journal Shell (`$ commande` + `Jarvis> réponse`) fait foi dans l'UI |

## 5. AIPD / RGPD by design (axe PhD 10)

- **Données traitées** : commandes tapées dans le Shell (locales par
  défaut), historique de conversation en mémoire (50 tours, non persisté),
  préférences Jarvis persistées localement (`ty.jarvis.ui.v1`,
  `ty.jarvis.muted.v1`, langue) dans le navigateur de l'utilisateur.
- **LLM activé par défaut, libre d'accès sans compte** (désactivable dans
  les réglages) : la commande inconnue et un contexte **minimisé**
  (compteurs, horaires) partent au proxy du serveur, qui essaie une chaîne
  de moteurs gratuits hébergés (ou le moteur explicite de l'exploitant via
  `JARVIS_LLM_URL`, sans repli externe) ; tous moteurs en échec → repli
  local (502 côté proxy).
- **Droits** : « oublie-moi » / bouton « Oublier Jarvis » efface
  historique, focus, dialogue en cours et toutes les préférences
  persistées Jarvis. La suppression de compte existante
  (`DELETE /auth/me`) reste le canal de suppression des données serveur.
- **Rétention** : historique mémoire 50 tours max ; funnel analytics
  Jarvis limité à {intent, confidence} et {code d'erreur TTS} (aucun
  texte libre), rétention backend existante (fichier borné).
- **Analyse d'impact** : pas de profilage automatisé décisionnel ; les
  actions sensibles exigent une confirmation humaine tapée. Risque
  résiduel principal : fuite du contenu des commandes inconnues vers le
  fournisseur LLM configuré — couvert par l'opt-in explicite et la
  minimisation ci-dessus.

## 6. Résilience et accessibilité (axes PhD 6/8/9)

- TTS : file d'énoncés + découpage par phrases (Chrome coupe les longs
  énoncés), départ différé après `cancel()`, attente `voiceschanged`,
  compteur d'erreurs moteur + événement `jarvis_voice_error` (aucun
  texte utilisateur dans la télémétrie).
- Dégradé texte-seul : si TTS absent ou muet, chaque réponse reste
  affichée dans le Shell (les deux Shells partagent le même historique
  via `SpatialBus.shellLines`).
- Les informations ne reposent pas que sur la couleur : la case OVNI
  est aussi nommée dans le Shell/hint (« bloc N (HH:MM) »), les réponses
  existent en texte, la verbosité courte/détaillée et l'échelle de police
  du Shell sont réglables. Reste à faire (non implémenté ici) : motifs
  non-couleur sur la carte, étude d'intelligibilité en bruit, teach-back.

## 7. LLM gratuit hébergé par défaut — zéro config utilisateur

Le proxy (`JarvisController`, route publique `POST /api/jarvis/llm`,
rate-limit IP 10/min + global 25/min) essaie une chaîne de moteurs
gratuits au format OpenAI-compatible, premier succès gagnant :

1. **Provider explicite** si `JARVIS_LLM_URL` est définie (env serveur) :
   ce moteur seul, aucun repli externe (`JARVIS_LLM_MODEL`,
   `JARVIS_LLM_API_KEY` selon le moteur) — ex. Ollama local
   `http://127.0.0.1:11434/v1/chat/completions` + `qwen2.5:3b`
   (`ollama pull qwen2.5:3b` une fois sur le serveur, ou profil Docker
   `docker/docker-compose.jarvis-llm.yml` en posant cette URL explicite) ;
2. sinon **Groq** (`llama-3.1-8b-instant`, tier gratuit sans carte,
   réponse ~1 s) si une clé serveur est présente (`JARVIS_LLM_API_KEY`
   ou `GROQ_API_KEY`) — une clé gratuite posée une fois par l'opérateur,
   jamais côté client ;
3. sinon relais anonymes gratuits, par ordre : **LLM7** (`gpt-oss:20b`,
   allowance anonyme best-effort) puis **Pollinations**
   (`openai-fast`, limité à 1 réponse / 45 s par IP par le fournisseur).

L'utilisateur n'installe rien, ne crée aucun compte LLM et ne règle rien :
le client est activé par défaut (réglage pour couper), timeout 45 s.
Tous moteurs en échec → 502 → le client retombe sur le cerveau local ;
rate-limit atteint → 429 → phrase de saturation explicite côté client.

Vérification honnête (tests live depuis la machine de développement,
2026-12-14) : Ollama local sans modèle téléchargé répond
`404 model not found` (ancien défaut, d'où la bascule) ; LLM7 anonyme
répond ~1 s mais son quota anonyme est épuisé en quelques appels
(429 `quota_exceeded`) ; Pollinations anonyme répond en ~5 s mais rejette
toute question rapprochée (402, 1/45 s par IP — IP du serveur, donc
partagée par tous les visiteurs). Sans clé Groq serveur, le service
fonctionne donc en best-effort throttlé ; avec la clé gratuite Groq,
le moteur principal répond vite et durablement. Le contrat partagé
(payload/réponse OpenAI-compatible), le lint PHP et l'appel de bout en
bout via le proxy local sont vérifiés.

## 8. Limites connues

- Études humaines (SUS/TLX, longitudinale, intelligibilité) : protocole
  décrit, **non conduites** — aucun gain utilisateur n'est affirmé.
- Chaîne gratuite hébergée par défaut = les commandes inconnues sortent
  vers le fournisseur du moteur qui répond (Groq/LLM7/Pollinations, ou le
  moteur explicite choisi par l'opérateur) ; seuls les compteurs/horaires
  minimisés accompagnent le message, aucun titre ni historique. Un moteur
  local explicite (`JARVIS_LLM_URL`, ex. Ollama) garde les données sur la
  machine, sans repli externe. Qualité bornée par les modèles gratuits
  utilisés. Un mode 100 % navigateur (WebLLM/Transformers.js, modèle
  téléchargé une fois dans le navigateur) n'est pas implémenté : trafic
  réseau zéro mais ~1–2 Go à télécharger et performance WebGPU variable.
- Calibration ECE non encore mesurée sur jugements humains ; les
  confiances sont des heuristiques par type d'intention.
- L'intention `focus-family` du parseur est quasi inatteignable : la
  détection de quête par tokens intercepte presque toujours la mention de
  famille avant elle (constat du benchmark, cas retiré du corpus).
- La galaxie (port scène) reste conditionnée au fond particules ;
  hors scène, Jarvis répond depuis le catalogue et les actions TreeYear
  réelles (tâches, claim confirmé, goto, inspect, drawer, navigation).
