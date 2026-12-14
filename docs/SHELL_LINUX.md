# Vrai shell Linux dans le shell de discussion

Le shell en bas du site (desktop, drawer, mobile via le drawer) est désormais
un **vrai bash Linux persistant**, **en plus** de ce qui existait déjà :
rien n'a été retiré.

## Ce qui ne change pas

- « Jarvis, bilan » (et toute commande commençant par `jarvis`) → Jarvis
  répond à voix haute et dans le shell, comme avant.
- **Le langage naturel libre aussi** (depuis 2026-12-14) : « hello »,
  « bonjour », une question, une phrase quelconque tapés dans le shell
  partent à Jarvis, qui répond **à voix haute et par écrit** — l'IA est à
  disposition dans ce shell, pas seulement derrière le préfixe « Jarvis, ».
- « inspect SLOT_BLOCK » et les noms d'entités Merise seuls (`USER`, `TASK`,
  `SLOT_BLOCK`, …) → la fiche Merise, comme avant.
- « inspect » suivi d'une entité inconnue → l'ancien repli HELP.
- Dialogue PillzBot, Jarvis parlé, lignes partagées desktop/drawer/mobile.
- Si le serveur n'a pas tmux/bwrap : l'API répond 503 et **tout** retombe
  sur l'ancien comportement (repli HELP), sans erreur visible cassante.

## Ce qui s'ajoute

Toute autre entrée est une **commande réelle** exécutée par un bash
interactif persistant (tmux), confiné dans bubblewrap :

- pipes, redirections, `&&`, `;`, variables, `export`, `cd` : l'état persiste
  d'une commande à l'autre (même session navigateur) ;
- prompt réel affiché devant la saisie : `rutkarf@treeyear:~/chemin$` ;
- **↑ / ↓** : historique des commandes (persisté dans le navigateur) ;
- **Tab** : complétion des fichiers du sandbox et des commandes système ;
- **Ctrl+C** (touche ou bouton qui apparaît pendant l'exécution) :
  interrompt la commande en cours dans le bash ;
- **Ctrl+L** ou `clear` : efface l'écran ;
- `shell-reset` : tue la session et repart d'un home sandboxé neuf ;
- `exit` : termine le bash (la commande suivante en ouvrira un neuf) ;
- sorties longues : suivies par scrutation tant que la commande tourne
  (`sleep`, boucles…), historique d'écran relevé à 500 lignes.

Exemples à essayer : `ls -la`, `pwd`, `mkdir essai && cd essai`,
`echo bonjour | tr a-z A-Z`, `export NOM=Astro && echo $NOM`,
`grep -r "SLOT" .`, `seq 1 20`, `top -b -n 1 | head` — et, côté Jarvis :
`hello`, `quelle heure est-il ?`, `bilan`, `montre la quête swap`…

### Routage d'une ligne tapée (`routeShellText`)

Dans l'ordre : préfixe « Jarvis, » → Jarvis ; entité Merise / `inspect …`
→ fiche Merise (+ repli HELP si inconnue) ; sinon `routeShellText` :

1. `!commande` (ou `$ commande`) → **bash forcé**, préfixe retiré (sinon
   bash interactif expanserait l'historique sur `!ls`) ;
2. dialogue Jarvis en cours (confirmation « oui/non », création guidée,
   clarification) → **Jarvis capte toutes les réponses** — avant ce
   routage, un « oui » tapé partait à bash en `command not found` ;
   `!…` reste l'échappatoire vers le shell ;
3. `shell-reset` → bash (réinitialisation du sandbox) ;
4. question (« … ? ») sans métacaractère shell → Jarvis ;
5. vraie commande shell (`isShellCommandText` : builtin/coreutil/dev
   connu en premier mot effectif — wrappers `sudo`/`command`/`env`
   résolus —, métacaractères `| > < ; && $…`, affectation `VAR=…`,
   invocation par chemin `./x`, `/usr/bin/ls`) → bash ;
6. tout le reste (salutations, phrases, questions ouvertes) → **Jarvis** :
   cerveau local déterministe (salutations, bilan, heure, solde, quêtes,
   création de tâche guidée, navigation…) ; pour les questions qu'il ne
   comprend pas, LLM via `/api/jarvis/llm` — **activé par défaut** et
   **libre d'accès, sans compte** (réglage « LLM (proxy serveur) » pour
   couper) : le proxy serveur essaie une chaîne de moteurs gratuits
   hébergés (Groq rapide si l'opérateur y a posé une clé gratuite,
   relais anonymes LLM7/Pollinations sinon), **zéro installation et zéro
   réglage pour l'utilisateur**, rate-limit IP + global côté proxy.
   Si tous les moteurs sont en échec, Jarvis répond avec le cerveau local
   (repli poli « reformulez » pour l'inconnu). Un moteur explicite reste
   possible côté opérateur via `JARVIS_LLM_URL` (ex. Ollama local,
   `ollama pull qwen2.5:3b` une fois sur le serveur) — sans repli externe. Réponse toujours dite à
   voix haute **et** écrite (`Jarvis> …`) dans le shell, **dans la langue
   du navigateur** (`navigator.languages`, recalée à chaque tour et sur
   `languagechange`) : fr/en selon le navigateur, anglais pour les autres
   langues navigateur (de, es… — le cerveau local ne parle que fr/en) ;
   seul un choix explicite (« réponds en anglais », persisté, effaçable
   via « oublie-moi ») prime sur le navigateur.

Limites assumées (le shell de discussion reste une zone de chat, pas un
émulateur de terminal) :

- une ligne à la fois (pas de here-doc multiligne collé) ;
- les programmes plein écran interactifs (vim, top en continu) s'affichent
  en texte brut dans le flux — préférez leurs modes batch (`top -b -n 1`) ;
- `help` seul reste la liste Merise historique (entité HELP) : le builtin
  bash s'obtient par `command help` ;
- sortie tronquée au-delà de 400 lignes par réponse (message « … »).

## Sandbox (le « vrai shell » ne voit pas la vraie machine)

Chaque session navigateur reçoit un id aléatoire (localStorage
`ty-shell-id`). Le backend lui crée, sous `apps/backend/writable/shell/<id>/` :

- un **home dédié** (`home/`, amorcé avec un `README.txt`, un `.bashrc`
  modifiable jamais réécrit, un `.hushlogin`) monté sur `/home/user` ;
- un bash lancé par `bwrap` : système en lecture seule, `/tmp` tmpfs privé,
  **réseau coupé** (`--unshare-net`), namespaces PID/IPC/UTS privés,
  environnement vidé (`--clearenv` : aucune clé serveur ne fuit),
  `--die-with-parent`, limites `ulimit -f`/`-u`.

Le vrai home (`/home/rutkarf`, le projet, la BDD…) n'existe pas dans la
sandbox : `cat ~/.bashrc` y lit le `.bashrc` du bac à sable. Un visiteur
anonyme peut donc utiliser le shell dès l'arrivée sur le site sans aucun
accès à la machine hôte. Sessions de plus de 7 jours nettoyées à la création
d'une nouvelle session.

## API

Sous `/api` (groupe public `cors`, jamais de 401 — l'intercepteur front
redirigerait vers `/login`) :

| Route | Body | Réponse |
| --- | --- | --- |
| POST `shell/session` | `{shellId?}` | `{shellId, created, prompt, cwd}` ou 503 |
| POST `shell/run` | `{shellId, input, waitMs?}` | `{lines, prompt, cwd, running, alive}` |
| POST `shell/capture` | `{shellId}` | idem (diff de scrutation) |
| POST `shell/interrupt` | `{shellId}` | idem après Ctrl+C |
| POST `shell/complete` | `{shellId, input}` | `{candidates, token, cwd}` |
| POST `shell/reset` | `{shellId}` | `{reset: true}` |

Mécanique : les touches sont envoyées au pane tmux (`send-keys`), le backend
diffuse le scrollback capturé (`capture-pane`) jusqu'à réapparition du prompt
détecté en dernière ligne, et ne renvoie que les lignes nouvelles. Aucune
entrée n'est concaténée à un shell PHP (`proc_open` en tableau d'arguments).

Réglages via l'environnement serveur (voir `apps/backend/env.example`) :
`SHELL_LINUX_ENABLED`, `SHELL_WAIT_MS`, `SHELL_TMUX_BIN`, `SHELL_BWRAP_BIN`,
`SHELL_BASH_BIN`. Prérequis serveur : `tmux` et `bubblewrap` dans le PATH.

## Fichiers

- Backend : `app/Libraries/LinuxShellService.php`,
  `app/Controllers/Api/ShellController.php`, routes dans `app/Config/Routes.php`.
- Front : `core/services/linux-shell.service.ts` (+ spec),
  branche ajoutée dans `desktop`/`drawer`, méthodes `clearShellLines` et
  plafond 500 lignes dans `spatial-bus.service.ts`.
- Tests : `apps/backend/tests/unit/LinuxShellServiceTest.php`,
  `linux-shell.service.spec.ts`, `core/interceptors/session.interceptor.spec.ts`.

## Incident 2026-12-13 — « le serveur n'a pas répondu » sur ls/cd/mkdir

Symptôme : `/shell/session` OK (session tmux créée), puis tout `run` en
403 et le front affichait le générique « le serveur n'a pas répondu ».
Chaîne causale complète (prouvée en curl avec jarre de cookies) :

1. **`apps/backend/.env` avait `security.regenerate = true`**, qui écrase
   `Config/Security.php` (`false`, « SPA: keep token stable »). Avec
   `tokenRandomize = true` + `regenerate = true`, **chaque POST réussi fait
   tourner le cookie CSRF** : le jeton caché par l'intercepteur Angular est
   brûlé après le premier POST (session), tous les suivants (run, capture,
   reset… et aussi tâches, game-pickup, analytics — vus en log) partent en
   `403 SecurityException`. Fix : `security.regenerate = false` dans `.env`
   **et** `env.example` (un `.env` neuf hérité de l'exemple ne peut plus
   réintroduire la panne).
2. **Le retry-on-403 de l'intercepteur était du code mort** : il cherchait
   `/csrf/` dans `err.error?.error`/`message`, or le payload CI4 réel est
   `{title: '…SecurityException', message: 'The action you requested is
   not allowed.'}`. Fix : `isCsrfFailure()` reconnaît ce payload, refetch
   dédupliqué du jeton, rejeu unique. Même avec un serveur en
   `regenerate=true`, le front s'auto-répare maintenant.
3. **Le service shell avalait toutes les erreurs** (« le serveur n'a pas
   répondu » pour 403 comme pour 503) et gardait `sessionReady=true` après
   échec → boucle morte silencieuse. Fix : `describeShellError()` affiche
   statut + code + raison (503 `missing: tmux,bwrap`, 403 CSRF, réseau…),
   diagnostic dédupliqué, `sessionReady=false` sur échec, `ensureSession`
   dédupliqué et silencieux sur Tab.
4. Durcissements backend trouvés dans les logs du même soir :
   `fclose()` sur descripteur déjà fermé → `TypeError` PHP 8 (gardé par
   `is_resource()`) ; `mkdir(): Not a directory`/courses de création →
   `ensureDir()` tolérant + parasite non-dossier écarté + **503 contrôlée
   au lieu de 500** (`ShellController::guard`) ; pane tmux zombie détecté
   et recréé ; `capability()` mis en cache par requête (il rescanne le PATH
   à chaque appel tmux, des dizaines de fois par commande).
5. **Plafond de sessions** (`SHELL_MAX_SESSIONS`, défaut 100) : les routes
   sont publiques, chaque visiteur anonyme laissait un tmux+bwrap+bash
   vivant jusqu'au sweep à 7 jours. Au-delà du plafond, les plus anciennes
   sont purgées (sessions > 7 jours inchangées).

Diagnostic rapide si ça remouille : `grep "api/shell" writable/logs/log-*.log`
(reason lisible côté front aussi) ; vérifier `security.regenerate` dans
`.env` (doit être `false`) et la présence de `tmux`/`bwrap` dans le PATH
du serveur PHP (`which tmux bwrap`).

## Axes d'amélioration futurs (PhD — état au 2026-12-13)

Appliqués dans cette reprise : CSRF SPA fiable (ci-dessus), erreurs
explicites, plafond de sessions, robustesse `mkdir`/`fclose`, cache de
capability, tests de non-régression (retry CSRF, diagnostics, parasite).

Restants, par priorité :

1. **Rate-limiting par IP** sur les routes shell publiques (jeton par IP/min,
   derrière le proxy de confiance) — le plafond global borne le total mais
   un seul client peut le saturer.
2. **Reaper d'inactivité** périodique (cron/`spark` programmé) plutôt que
   le seul sweep opportuniste à la création ; aujourd'hui un parc de
   sessions dormantes ne se purge qu'au prochain visiteur.
3. **PTY/WebSocket réel** (xterm.js + `tmux pipe-pane`/attach) pour les
   programmes interactifs (vim, top) au lieu de la capture-diff — refonte,
   pas un correctif.
4. **`spark serve` mono-thread en dev** : un `run` de 3 s bloque toutes les
   autres requêtes API (php -S mono-processus) ; en pré-prod préférer
   php-fpm, ou `PHP_CLI_SERVER_WORKERS` ≥ 4 documenté dans le runbook.
5. **Prompt `user@` homogène** : `\u` affiche le nom uid de l'hôte
   (`rutkarf@treeyear`) via `/etc/passwd` en lecture seule ; obtenir `user@`
   exigerait un uid factice + mapping d'ownership du home bind — cosmétique.
6. **Une seule instance `ng serve`** en dev (deux processus écoutent :4200,
   IPv4 et IPv6 ::1 — sources de confusion d'origine/cookies ciblées
   ci-dessus) : script unique `npm start` + kill de l'ancien.
