<?php

namespace App\Libraries;

/**
 * Vrai shell Linux persistant derrière le shell de discussion TreeYear.
 *
 * Chaque session = un vrai bash interactif dans tmux, lui-même confiné dans
 * bubblewrap (bwrap) :
 *  - home sandbox dédié (<writable>/shell/<id>/home), monté sur /home/user ;
 *    le vrai home de la machine n'existe pas dans la sandbox ;
 *  - système monté en lecture seule, /tmp tmpfs privé, réseau coupé
 *    (--unshare-net), namespace PID/IPC/UTS privés, environnement vidé
 *    (--clearenv : aucune clé serveur ne fuit dans le shell) ;
 *  - limites légères (ulimit fichier/nproc) + timeouts côté capture.
 *
 * Le backend pilote tmux par capture d'écran : envoi de la commande en
 * touches littérales, puis diff du scrollback jusqu'à réapparition du
 * prompt. Aucune entrée utilisateur n'est jamais concaténée à un shell PHP :
 * tous les appels passent par proc_open() en tableau d'arguments.
 *
 * Si tmux/bwrap sont absents (hébergement classique), capability() le dit et
 * le contrôleur répond 503 : le shell de discussion d'origine (Jarvis,
 * inspect Merise) continue de fonctionner intact côté client.
 */
class LinuxShellService
{
    private const SESSION_PREFIX = 'ty-';
    private const PROMPT_HOST = 'treeyear';
    private const CAPTURE_LINES = 1000;
    private const SEEN_MAX_BYTES = 524288;
    private const LINES_MAX = 400;
    private const INPUT_MAX = 2000;

    private string $root;

    /** @var array{available:bool,reason?:string,tmux:?string,bwrap:?string,bash:?string}|null */
    private ?array $capabilityCache = null;

    public function __construct(?string $root = null)
    {
        $base = $root ?: (defined('WRITEPATH') ? WRITEPATH : dirname(__DIR__, 2) . '/writable/');
        $this->root = rtrim($base, '/') . '/shell';
    }

    // ------------------------------------------------------------------ ids

    public static function newShellId(): string
    {
        return bin2hex(random_bytes(16));
    }

    public static function isValidShellId(string $id): bool
    {
        return (bool) preg_match('/^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/', $id);
    }

    private function sessionDir(string $id): string
    {
        return $this->root . '/' . $id;
    }

    private function homeDir(string $id): string
    {
        return $this->sessionDir($id) . '/home';
    }

    private function seenPath(string $id): string
    {
        return $this->sessionDir($id) . '/seen.txt';
    }

    private function sessionName(string $id): string
    {
        return self::SESSION_PREFIX . $id;
    }

    // ------------------------------------------------------------ capability

    private function binary(string $envKey, string $name): ?string
    {
        $forced = trim((string) (getenv($envKey) ?: ''));
        if ($forced !== '') {
            return is_executable($forced) ? $forced : null;
        }
        foreach (explode(PATH_SEPARATOR, (string) (getenv('PATH') ?: '/usr/bin:/bin')) as $dir) {
            $candidate = rtrim($dir, '/') . '/' . $name;
            if (is_executable($candidate)) {
                return $candidate;
            }
        }
        return null;
    }

    /** @return array{available:bool,reason?:string,tmux:?string,bwrap:?string,bash:?string} */
    public function capability(): array
    {
        // Cache par requête : tmux() est appelé des dizaines de fois par
        // commande (scrutation) — sans cache, chaque appel rescanne le PATH
        // pour trois binaires.
        if ($this->capabilityCache !== null) {
            return $this->capabilityCache;
        }
        $enabled = trim((string) (getenv('SHELL_LINUX_ENABLED') ?: '1'));
        if (in_array(strtolower($enabled), ['0', 'false', 'no', 'off'], true)) {
            return $this->capabilityCache = ['available' => false, 'reason' => 'SHELL_LINUX_ENABLED=0', 'tmux' => null, 'bwrap' => null, 'bash' => null];
        }
        $tmux  = $this->binary('SHELL_TMUX_BIN', 'tmux');
        $bwrap = $this->binary('SHELL_BWRAP_BIN', 'bwrap');
        $bash  = $this->binary('SHELL_BASH_BIN', 'bash');
        if ($tmux === null || $bwrap === null || $bash === null) {
            $missing = [];
            if ($tmux === null) {
                $missing[] = 'tmux';
            }
            if ($bwrap === null) {
                $missing[] = 'bwrap';
            }
            if ($bash === null) {
                $missing[] = 'bash';
            }

            return $this->capabilityCache = ['available' => false, 'reason' => 'missing: ' . implode(',', $missing), 'tmux' => $tmux, 'bwrap' => $bwrap, 'bash' => $bash];
        }

        return $this->capabilityCache = ['available' => true, 'tmux' => $tmux, 'bwrap' => $bwrap, 'bash' => $bash];
    }

    public function waitMsDefault(): int
    {
        $v = (int) (getenv('SHELL_WAIT_MS') ?: 3000);

        return max(0, min(9000, $v));
    }

    // --------------------------------------------------------------- helpers

    /** @return array{0:int,1:string,2:string} [code, stdout, stderr] */
    private function runCmd(array $argv, float $timeoutSeconds = 5.0): array
    {
        $pipes = [];
        $proc  = @proc_open($argv, [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        if (! is_resource($proc)) {
            return [127, '', 'proc_open failed'];
        }
        fclose($pipes[0]);
        stream_set_blocking($pipes[1], false);
        stream_set_blocking($pipes[2], false);
        $out     = '';
        $err     = '';
        $deadline = microtime(true) + $timeoutSeconds;
        while (true) {
            $out .= (string) stream_get_contents($pipes[1]);
            $err .= (string) stream_get_contents($pipes[2]);
            $status = proc_get_status($proc);
            if (! $status['running']) {
                $out .= (string) stream_get_contents($pipes[1]);
                $err .= (string) stream_get_contents($pipes[2]);
                break;
            }
            if (microtime(true) > $deadline) {
                proc_terminate($proc, 9);
                break;
            }
            usleep(20000);
        }
        // Dernier drain terminé : fermer les pipes SEULEMENT s'ils sont
        // encore valides. Un fclose() sur un descripteur déjà fermé lève
        // TypeError sous PHP 8 (vu en log sur /shell/session) — l'handler
        // CI4 le convertissait en 500. is_resource() rend ce chemin sûr
        // quelle que soit la course avec la fin du processus.
        foreach ([1, 2] as $fd) {
            if (isset($pipes[$fd]) && is_resource($pipes[$fd])) {
                fclose($pipes[$fd]);
            }
        }
        $code = proc_close($proc);

        return [(int) $code, $out, $err];
    }

    /** Retire les échappements ANSI/CS-OSC et les contrôles (hors \t). */
    public static function stripAnsi(string $text): string
    {
        $text = preg_replace('/\x1b\[[0-9;?]*[ -\/]*[@-~]/', '', $text) ?? $text;
        $text = preg_replace('/\x1b\][^\x07\x1b]*(\x07|\x1b\\\\)/', '', $text) ?? $text;
        $text = str_replace(["\r\n", "\r"], "\n", $text);

        return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $text) ?? $text;
    }

    /**
     * Une ligne de prompt PS1 = `<user>@treeyear:<cwd>$` (espace final souvent
     * rogné par capture-pane).
     *
     * @return array{prompt:string,cwd:string}|null
     */
    public static function parsePromptLine(string $line): ?array
    {
        $line = rtrim($line);
        if (! preg_match('/^(\S+@' . self::PROMPT_HOST . '):(.+)\$$/', $line, $m)) {
            return null;
        }

        return ['prompt' => $line, 'cwd' => $m[2]];
    }

    public static function isPromptLine(string $line): bool
    {
        return self::parsePromptLine($line) !== null;
    }

    /**
     * Lignes nouvelles entre deux captures plein écran : suffixe après le
     * plus long préfixe commun ligne à ligne (les repeintures d'écran
     * retrouvent donc leurs lignes, au pire dupliquées).
     *
     * @return list<string>
     */
    public static function diffLines(string $prev, string $current): array
    {
        if ($current === '' || $current === $prev) {
            return [];
        }
        if ($prev !== '' && str_starts_with($current, $prev)) {
            $suffix = substr($current, strlen($prev));

            return $suffix === '' ? [] : explode("\n", $suffix);
        }
        $prevLines = explode("\n", $prev);
        $curLines  = explode("\n", $current);
        $common    = 0;
        $max       = min(count($prevLines), count($curLines));
        while ($common < $max && $prevLines[$common] === $curLines[$common]) {
            $common++;
        }

        return array_slice($curLines, $common);
    }

    /**
     * Nettoie les lignes fraîches : saute les lignes de prompt intermédiaires
     * (l'écho de la commande suivante), garde le dernier prompt comme prompt
     * courant, tronque au-delà de LINES_MAX lignes.
     *
     * @param  list<string> $lines
     * @return array{lines:list<string>,prompt:?string,cwd:?string}
     */
    public static function cleanOutput(array $lines): array
    {
        $prompt = null;
        $cwd    = null;
        $kept   = [];
        foreach ($lines as $line) {
            $parsed = self::parsePromptLine($line);
            if ($parsed !== null) {
                $prompt = $parsed['prompt'];
                $cwd    = $parsed['cwd'];
                continue;
            }
            $kept[] = $line;
        }
        // Lignes vides en tête/queue du lot : bruit de capture, pas du contenu.
        while ($kept !== [] && trim($kept[0]) === '') {
            array_shift($kept);
        }
        while ($kept !== [] && trim($kept[count($kept) - 1]) === '') {
            array_pop($kept);
        }
        if (count($kept) > self::LINES_MAX) {
            $kept = array_merge(
                ['… (sortie tronquée côté serveur, ' . count($kept) . ' lignes) …'],
                array_slice($kept, -self::LINES_MAX),
            );
        }

        return ['lines' => array_values($kept), 'prompt' => $prompt, 'cwd' => $cwd];
    }

    /** Une ligne d'entrée shell : pas de saut de ligne, pas de contrôles. */
    public static function sanitizeInput(string $input): string
    {
        $input = str_replace(["\r\n", "\r", "\n"], ' ', $input);
        $input = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $input) ?? $input;
        $len   = function_exists('mb_substr') ? mb_substr($input, 0, self::INPUT_MAX) : substr($input, 0, self::INPUT_MAX);

        return trim($len);
    }

    // ------------------------------------------------------------ filesystem

    /**
     * mkdir() tolérant aux courses : plusieurs requêtes concurrentes pour
     * la même session neuve peuvent créer le même dossier en même temps —
     * sous CI4 (warnings → ErrorException en dev), un simple « File exists »
     * devenait un 500. On supprime l'avertissement et on tranche sur
     * is_dir() final.
     */
    private function ensureDir(string $path): bool
    {
        if (is_dir($path)) {
            return true;
        }
        @mkdir($path, 0700, true);

        return is_dir($path);
    }

    private function seedHome(string $id): void
    {
        $home = $this->homeDir($id);
        // Garde défensive : si un fichier parasite tient la place du dossier
        // de session, on repart proprement (tout non-dossier : fichier,
        // lien, fifo…). Sans ça, mkdir() récursif lève « Not a directory ».
        $dir = $this->sessionDir($id);
        if (file_exists($dir) && ! is_dir($dir)) {
            @unlink($dir);
        }
        if (! $this->ensureDir($home)) {
            throw new \RuntimeException('shell home unavailable: ' . $id);
        }
        $bashrc = $home . '/.bashrc';
        if (! is_file($bashrc)) {
            file_put_contents($bashrc, implode("\n", [
                '# TreeYear — shell Linux sandboxé. Ce fichier est à toi :',
                '# le backend ne le réécrit jamais.',
                'export PS1=\'\\u@' . self::PROMPT_HOST . ':\\w\\$ \'',
                'export HISTFILE="$HOME/.bash_history"',
                'export HISTSIZE=1000 HISTFILESIZE=1000',
                'PROMPT_COMMAND=\'history -a\'',
                'alias ll=\'ls -la\'',
                '',
            ]));
        }
        $hush = $home . '/.hushlogin';
        if (! is_file($hush)) {
            file_put_contents($hush, '');
        }
        $readme = $home . '/README.txt';
        if (! is_file($readme)) {
            file_put_contents($readme, implode("\n", [
                'Bienvenue dans ton vrai shell Linux TreeYear (bash sandboxé).',
                '',
                'Tu es dans un bac à sable jetable : ce dossier est ton home,',
                'le reste de la machine est invisible et le réseau est coupé.',
                'Essaie : ls, pwd, echo bonjour | tr a-z A-Z, mkdir essai, cd essai…',
                '"shell-reset" dans le shell de discussion repart de zéro.',
                '',
            ]));
        }
    }

    private function removeSessionDir(string $id): void
    {
        if (! self::isValidShellId($id)) {
            return;
        }
        $dir = $this->sessionDir($id);
        if (! str_starts_with($dir, $this->root . '/') || ! is_dir($dir)) {
            return;
        }
        $iterator = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($iterator as $entry) {
            $entry->isDir() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
        }
        @rmdir($dir);
    }

    /** Plafond de sessions simultanées (défaut 100, SHELL_MAX_SESSIONS). */
    private function maxSessions(): int
    {
        $v = (int) (getenv('SHELL_MAX_SESSIONS') ?: 100);

        return max(1, $v);
    }

    /**
     * Nettoyage opportuniste : sessions de plus de 7 jours supprimées, et
     * au-delà de maxSessions() les plus anciennes d'abord (la session de
     * la requête courante est toujours protégée). Les routes shell sont
     * publiques : sans plafond, chaque visiteur anonyme laisserait un
     * tmux+bwrap+bash vivant jusqu'au sweep hebdomadaire.
     */
    private function sweep(string $exceptId = ''): void
    {
        if (! is_dir($this->root)) {
            return;
        }
        $expiry = time() - 7 * 86400;
        $alive  = [];
        foreach (scandir($this->root) ?: [] as $entry) {
            if ($entry === '.' || $entry === '..' || ! self::isValidShellId($entry)) {
                continue;
            }
            $dir = $this->sessionDir($entry);
            if (! is_dir($dir)) {
                continue;
            }
            // filemtime() peut échouer si un concurrent supprime entre le
            // scandir et le stat : on repart sur mtime=now (on garde).
            $mtime = @filemtime($dir);
            $alive[$entry] = $mtime === false ? time() : $mtime;
        }
        $toRemove = [];
        foreach ($alive as $entry => $mtime) {
            if ($mtime < $expiry) {
                $toRemove[] = $entry;
            }
        }
        $survivors = count($alive) - count($toRemove);
        if ($survivors > $this->maxSessions()) {
            asort($alive);
            $excess = $survivors - $this->maxSessions();
            foreach (array_keys($alive) as $entry) {
                if ($excess <= 0) {
                    break;
                }
                if ($entry === $exceptId || in_array($entry, $toRemove, true)) {
                    continue;
                }
                $toRemove[] = $entry;
                $excess--;
            }
        }
        $cap = null;
        foreach ($toRemove as $entry) {
            if ($entry === $exceptId) {
                continue;
            }
            $cap ??= $this->capability();
            if (! empty($cap['tmux'])) {
                $this->runCmd([$cap['tmux'], 'kill-session', '-t', $this->sessionName($entry)], 3.0);
            }
            $this->removeSessionDir($entry);
        }
    }

    private function readSeen(string $id): string
    {
        $path = $this->seenPath($id);

        return is_file($path) ? (string) file_get_contents($path) : '';
    }

    private function writeSeen(string $id, string $text): void
    {
        if (strlen($text) > self::SEEN_MAX_BYTES) {
            $text = substr($text, -self::SEEN_MAX_BYTES);
        }
        @file_put_contents($this->seenPath($id), $text, LOCK_EX);
    }

    // ------------------------------------------------------------------ tmux

    private function tmux(array $args, float $timeout = 5.0): array
    {
        $cap = $this->capability();
        if (empty($cap['tmux'])) {
            return [127, '', 'tmux unavailable'];
        }

        return $this->runCmd(array_merge([$cap['tmux']], $args), $timeout);
    }

    private function sessionExists(string $id): bool
    {
        [$code] = $this->tmux(['has-session', '-t', $this->sessionName($id)], 3.0);

        return $code === 0;
    }

    private function capture(string $id): ?string
    {
        [$code, $out] = $this->tmux(['capture-pane', '-t', $this->sessionName($id), '-p', '-J', '-S', '-' . self::CAPTURE_LINES], 5.0);
        if ($code !== 0) {
            return null;
        }

        return self::stripAnsi($out);
    }

    private function wrappedCommand(string $id, array $cap): string
    {
        $home  = $this->homeDir($id);
        $inner = 'ulimit -f 262144 -u 512 2>/dev/null; exec bash -l';
        $args  = [
            $cap['bwrap'],
            '--ro-bind', '/usr', '/usr',
            '--ro-bind', '/bin', '/bin',
            '--ro-bind', '/lib', '/lib',
            '--ro-bind', '/lib64', '/lib64',
            '--ro-bind', '/etc', '/etc',
            '--bind', $home, '/home/user',
            '--tmpfs', '/tmp',
            '--proc', '/proc',
            '--dev', '/dev',
            '--unshare-net', '--unshare-ipc', '--unshare-uts',
            '--hostname', self::PROMPT_HOST,
            '--clearenv',
            '--setenv', 'HOME', '/home/user',
            '--setenv', 'USER', 'user',
            '--setenv', 'LOGNAME', 'user',
            '--setenv', 'SHELL', '/bin/bash',
            '--setenv', 'TERM', 'xterm-256color',
            '--setenv', 'LANG', 'C.UTF-8',
            '--setenv', 'PATH', '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
            '--die-with-parent',
            '--chdir', '/home/user',
            $cap['bash'], '-c', $inner,
        ];

        return implode(' ', array_map(static fn ($a) => escapeshellarg((string) $a), $args));
    }

    private function panePrompt(string $text): ?array
    {
        $lines = explode("\n", $text);
        for ($i = count($lines) - 1; $i >= 0; $i--) {
            if (trim($lines[$i]) === '') {
                continue;
            }

            return self::parsePromptLine($lines[$i]);
        }

        return null;
    }

    // ------------------------------------------------------------- lifecycle

    /**
     * Crée (ou retrouve) la session tmux+bwrap de l'id donné.
     *
     * @return array{ok:bool,status:int,error?:string,reason?:string,shellId:string,created:bool,prompt?:string,cwd?:string}
     */
    public function ensureSession(string $id): array
    {
        $cap = $this->capability();
        if (! $cap['available']) {
            return ['ok' => false, 'status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => $cap['reason'] ?? 'unavailable', 'shellId' => $id, 'created' => false];
        }
        if (! $this->ensureDir($this->root)) {
            return ['ok' => false, 'status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => 'shell root unavailable', 'shellId' => $id, 'created' => false];
        }
        if (! is_file($this->root . '/index.html')) {
            @file_put_contents($this->root . '/index.html', '');
        }
        try {
            $this->seedHome($id);
        } catch (\Throwable $e) {
            // Jamais de 500 pour un home sandboxé capricieux (course, disque,
            // parasite) : le client affiche la raison et retombe sur Merise.
            log_message('error', 'TreeYear shell seedHome failed for {id}: {msg}', ['id' => $id, 'msg' => $e->getMessage()]);

            return ['ok' => false, 'status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => 'shell home unavailable', 'shellId' => $id, 'created' => false];
        }
        $this->sweep($id);

        $existingText = $this->sessionExists($id) ? $this->capture($id) : null;
        if ($existingText !== null) {
            $prompt = $this->panePrompt($existingText);

            return ['ok' => true, 'status' => 200, 'shellId' => $id, 'created' => false,
                'prompt' => $prompt['prompt'] ?? 'user@' . self::PROMPT_HOST . ':~$', 'cwd' => $prompt['cwd'] ?? '~'];
        }
        if ($this->sessionExists($id)) {
            // Session tmux présente mais pane capturable = non (bash mort,
            // pane fermé) : on la tue et on repart sur une création propre
            // plutôt que de servir un shell zombie « ok ».
            $this->tmux(['kill-session', '-t', $this->sessionName($id)], 3.0);
        }

        [$code] = $this->tmux([
            'new-session', '-d', '-s', $this->sessionName($id),
            '-x', '120', '-y', '30',
            $this->wrappedCommand($id, $cap),
        ], 8.0);
        if ($code !== 0) {
            return ['ok' => false, 'status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => 'tmux new-session failed', 'shellId' => $id, 'created' => false];
        }

        // Attendre le premier prompt (au plus ~4 s), puis bassiner le seen :
        // la bannière motd initiale ne sera jamais renvoyée au client.
        $prompt = null;
        $text   = '';
        for ($i = 0; $i < 40; $i++) {
            $cur = $this->capture($id);
            if ($cur === null) {
                break;
            }
            $text = $cur;
            $prompt = $this->panePrompt($cur);
            if ($prompt !== null) {
                break;
            }
            usleep(100000);
        }
        if ($prompt === null) {
            $this->tmux(['kill-session', '-t', $this->sessionName($id)], 3.0);

            return ['ok' => false, 'status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => 'sandbox bash did not start', 'shellId' => $id, 'created' => false];
        }
        $this->writeSeen($id, $text);
        if (is_dir($this->sessionDir($id))) {
            @touch($this->sessionDir($id));
        }

        return ['ok' => true, 'status' => 200, 'shellId' => $id, 'created' => true,
            'prompt' => $prompt['prompt'], 'cwd' => $prompt['cwd']];
    }

    public function resetSession(string $id): void
    {
        $this->tmux(['kill-session', '-t', $this->sessionName($id)], 3.0);
        $this->removeSessionDir($id);
    }

    // -------------------------------------------------------------- execution

    private function sendLiteral(string $id, string $text): void
    {
        if ($text !== '') {
            $this->tmux(['send-keys', '-t', $this->sessionName($id), '-l', $text], 3.0);
        }
    }

    private function sendEnter(string $id): void
    {
        $this->tmux(['send-keys', '-t', $this->sessionName($id), 'Enter'], 3.0);
    }

    /**
     * Attend la fin de la commande en cours : prompt réapparu en dernière
     * ligne non vide, stable sur deux captures consécutives.
     *
     * @return array{done:bool,alive:bool,text:string}
     */
    private function awaitPrompt(string $id, int $waitMs): array
    {
        $deadline = microtime(true) + $waitMs / 1000.0;
        $stable   = null;
        $text     = $this->readSeen($id);
        do {
            $cur = $this->capture($id);
            if ($cur === null) {
                return ['done' => true, 'alive' => false, 'text' => $text];
            }
            $text = $cur;
            if ($this->panePrompt($cur) !== null) {
                if ($stable === $cur) {
                    return ['done' => true, 'alive' => true, 'text' => $cur];
                }
                $stable = $cur;
            } else {
                $stable = null;
            }
            if (microtime(true) >= $deadline) {
                break;
            }
            usleep(120000);
        } while (true);

        return ['done' => false, 'alive' => true, 'text' => $text];
    }

    /** @return array{lines:list<string>,prompt:?string,cwd:?string,running:bool,alive:bool} */
    private function collectDiff(string $id, string $currentText, bool $running, bool $alive): array
    {
        $prev  = $this->readSeen($id);
        $fresh = self::diffLines($prev, $currentText);
        $this->writeSeen($id, $currentText);
        $path      = $this->panePrompt($currentText);
        $cleaned   = self::cleanOutput($fresh);
        $cleaned['running'] = $running;
        $cleaned['alive']   = $alive;
        if ($path !== null) {
            $cleaned['prompt'] = $path['prompt'];
            $cleaned['cwd']    = $path['cwd'];
        }

        return $cleaned;
    }

    /** @return array{ok:bool,status:int,error?:string,result?:array} */
    public function run(string $id, string $input, ?int $waitMs): array
    {
        $session = $this->ensureSession($id);
        if (! $session['ok']) {
            return ['ok' => false, 'status' => $session['status'], 'error' => $session['error'] ?? 'SHELL_UNAVAILABLE'];
        }
        $input = self::sanitizeInput($input);
        $this->sendLiteral($id, $input);
        $this->sendEnter($id);

        $wait  = $waitMs === null ? $this->waitMsDefault() : max(0, min(9000, $waitMs));
        $await = $this->awaitPrompt($id, $wait);
        $result = $this->collectDiff($id, $await['text'], ! $await['done'], $await['alive']);

        // Première ligne fraîche : l'écho « prompt + commande tapée » du tty.
        // Le client affiche déjà sa propre ligne `$ commande` — on la retire
        // (match exact sur le texte tapé, capture -J = lignes logiques).
        foreach ($result['lines'] as $i => $line) {
            if (preg_match('/^\S+@' . self::PROMPT_HOST . ':.+\$ (.*)$/', $line, $m) && $m[1] === $input) {
                array_splice($result['lines'], $i, 1);
                break;
            }
            if (trim($line) !== '') {
                break;
            }
        }
        if (! $await['alive']) {
            // ex. « exit » : la session est morte, on repartira d'une neuve.
            $this->resetSession($id);
            $result['alive'] = false;
        }
        if (is_dir($this->sessionDir($id))) {
            @touch($this->sessionDir($id));
        }

        return ['ok' => true, 'status' => 200, 'result' => $result];
    }

    /** @return array{ok:bool,status:int,error?:string,result?:array} */
    public function captureDiff(string $id): array
    {
        $session = $this->ensureSession($id);
        if (! $session['ok']) {
            return ['ok' => false, 'status' => $session['status'], 'error' => $session['error'] ?? 'SHELL_UNAVAILABLE'];
        }
        $text = $this->capture($id);
        if ($text === null) {
            $this->resetSession($id);

            return ['ok' => true, 'status' => 200, 'result' => ['lines' => [], 'prompt' => null, 'cwd' => null, 'running' => false, 'alive' => false]];
        }

        return ['ok' => true, 'status' => 200, 'result' => $this->collectDiff($id, $text, $this->panePrompt($text) === null, true)];
    }

    /** @return array{ok:bool,status:int,error?:string,result?:array} */
    public function interrupt(string $id): array
    {
        $session = $this->ensureSession($id);
        if (! $session['ok']) {
            return ['ok' => false, 'status' => $session['status'], 'error' => $session['error'] ?? 'SHELL_UNAVAILABLE'];
        }
        $this->tmux(['send-keys', '-t', $this->sessionName($id), 'C-c'], 3.0);
        $await = $this->awaitPrompt($id, 1200);

        return ['ok' => true, 'status' => 200, 'result' => $this->collectDiff($id, $await['text'], ! $await['done'], $await['alive'])];
    }

    // -------------------------------------------------------------- completion

    private function paneCwdInside(string $id): ?string
    {
        [$code, $out] = $this->tmux(['display-message', '-t', $this->sessionName($id), '-p', '-F', '#{pane_current_path}'], 3.0);
        $cwd = trim($out);
        if ($code !== 0 || $cwd === '' || ! str_starts_with($cwd, '/home/user')) {
            return null;
        }

        return $cwd === '/home/user' ? '' : substr($cwd, strlen('/home/user'));
    }

    /**
     * Complétion Tab (fichiers du sandbox + commandes du PATH système).
     *
     * @return array{ok:bool,status:int,error?:string,candidates:list<string>,token:string,cwd:string}
     */
    public function complete(string $id, string $input): array
    {
        $session = $this->ensureSession($id);
        if (! $session['ok']) {
            return ['ok' => false, 'status' => $session['status'], 'error' => $session['error'] ?? 'SHELL_UNAVAILABLE', 'candidates' => [], 'token' => '', 'cwd' => (string) ($session['cwd'] ?? '~')];
        }
        $input  = self::sanitizeInput($input);
        $parts  = preg_split('/\s+/', $input) ?: [''];
        $atWord = $input === '' || preg_match('/\s$/', $input);
        $token  = $atWord ? '' : (string) end($parts);
        $first  = $atWord ? trim($input) === '' : count($parts) === 1;
        $relCwd = $this->paneCwdInside($id) ?? '';
        $home   = $this->homeDir($id);

        $candidates = [];
        if (str_contains($token, '/') || ! $first) {
            // Complétion de chemins (fichiers, ou dossiers seuls après cd).
            $dirPart  = str_contains($token, '/') ? dirname($token) : '.';
            $basePart = str_contains($token, '/') ? basename($token) : $token;
            if ($dirPart === '.' || $dirPart === '') {
                $fsDir  = $home . $relCwd;
                $prefix = $dirPart === '.' ? $basePart : ($dirPart . '/' . $basePart);
                $base   = $basePart;
            } else {
                $joined = ltrim($relCwd . '/' . $dirPart, '/');
                $fsDir  = $home . '/' . $joined;
                $prefix = $token;
                if (str_starts_with($dirPart, '/')) {
                    // Chemins absolus hors sandbox : rien à proposer.
                    $candidates = [];
                    $fsDir      = null;
                }
                $base = $basePart;
            }
            if ($fsDir !== null && is_dir($fsDir)) {
                $onlyDirs = ($parts[0] ?? '') === 'cd';
                foreach (scandir($fsDir) ?: [] as $entry) {
                    if ($entry === '.' || $entry === '..' || ! str_starts_with($entry, $base)) {
                        continue;
                    }
                    $full = $fsDir . '/' . $entry;
                    if ($onlyDirs && ! is_dir($full)) {
                        continue;
                    }
                    $candidates[] = ($dirPart === '.' || $dirPart === '' ? '' : $dirPart . '/') . $entry . (is_dir($full) ? '/' : '');
                }
                if ($dirPart !== '.' && $dirPart !== '' && ! str_starts_with($dirPart, '/')) {
                    $candidates = array_map(static fn ($c) => preg_replace('/^\.\//', '', $c) ?? $c, $candidates);
                }
            }
        } else {
            // Premier mot : fichiers du cwd + commandes système.
            $fsDir = $home . $relCwd;
            if (is_dir($fsDir)) {
                foreach (scandir($fsDir) ?: [] as $entry) {
                    if ($entry !== '.' && $entry !== '..' && str_starts_with($entry, $token)) {
                        $candidates[] = $entry . (is_dir($fsDir . '/' . $entry) ? '/' : '');
                    }
                }
            }
            foreach (['/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'] as $binDir) {
                if (! is_dir($binDir)) {
                    continue;
                }
                foreach (scandir($binDir) ?: [] as $entry) {
                    if (str_starts_with($entry, $token) && is_executable($binDir . '/' . $entry)) {
                        $candidates[] = $entry;
                    }
                }
            }
        }

        $candidates = array_values(array_unique($candidates));
        sort($candidates, SORT_STRING);
        $candidates = array_slice($candidates, 0, 60);
        $cwdDisplay = $relCwd === '' ? '~' : '~/' . ltrim($relCwd, '/');

        return ['ok' => true, 'status' => 200, 'candidates' => $candidates, 'token' => $token, 'cwd' => $cwdDisplay];
    }
}
