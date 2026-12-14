import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { SpatialBus } from './spatial-bus.service';

export interface LinuxShellResult {
  lines?: string[];
  prompt?: string;
  cwd?: string;
  running?: boolean;
  alive?: boolean;
}

interface ShellSessionResponse {
  shellId: string;
  created: boolean;
  prompt?: string;
  cwd?: string;
}

interface ShellCompleteResponse {
  candidates: string[];
  token: string;
  cwd?: string;
}

const ID_KEY = 'ty-shell-id';
const HISTORY_KEY = 'ty-shell-history';

export const SHELL_BANNER_LINES: readonly string[] = [
  '# tape une phrase (« bonjour », une question…) : Jarvis répond à voix haute et par écrit',
  '# vraies commandes Linux → bash sandboxé (ls, pwd, cd, pipes…) · « !ls » force bash, « inspect SLOT_BLOCK » inchangé',
];

/** Historique ↑/↓ : anti-doublon consécutif, plafond 100 entrées. */
export function shellHistoryPush(history: readonly string[], command: string): string[] {
  const trimmed = command.trim();
  if (!trimmed || history[history.length - 1] === trimmed) return [...history];
  return [...history, trimmed].slice(-100);
}

/** Navigation dans l'historique ; `index` -1 = ligne en cours de frappe. */
export function shellHistoryStep(
  history: readonly string[],
  index: number,
  direction: 'up' | 'down',
  draft: string,
): { index: number; value: string } {
  if (!history.length) return { index, value: draft };
  if (direction === 'up') {
    const next = index < 0 ? history.length - 1 : Math.max(0, index - 1);
    return { index: next, value: history[next] };
  }
  if (index < 0) return { index, value: draft };
  const next = index + 1;
  if (next >= history.length) return { index: -1, value: draft };
  return { index: next, value: history[next] };
}

/** Plus long préfixe commun (complétion Tab façon bash). */
export function shellCommonPrefix(values: readonly string[]): string {
  if (!values.length) return '';
  let prefix = values[0];
  for (const value of values.slice(1)) {
    while (!value.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
      if (!prefix) return '';
    }
  }
  return prefix;
}

/**
 * Applique une complétion sur le dernier mot de la ligne.
 * Un candidat → remplacement (+ espace, sauf dossier). Plusieurs →
 * préfixe commun si plus long ; sinon la liste est à afficher (2ᵉ Tab).
 */
export function applyShellCompletion(
  input: string,
  token: string,
  candidates: readonly string[],
): { input: string; list: string[] | null } {
  if (!candidates.length) return { input, list: null };
  const base = token && input.endsWith(token) ? input.slice(0, -token.length) : input;
  if (candidates.length === 1) {
    const candidate = candidates[0];
    return { input: base + candidate + (candidate.endsWith('/') ? '' : ' '), list: null };
  }
  const common = shellCommonPrefix(candidates);
  if (common.length > token.length) return { input: base + common, list: null };
  return { input, list: [...candidates] };
}

/**
 * Commandes reconnues comme du vrai shell (builtins bash + coreutils +
 * outils dev/réseau courants). Le premier mot effectif d'une ligne qui
 * est dans cette liste part à bash ; tout le reste est du langage naturel
 * pour Jarvis. Liste volontairement large : le coût d'un faux « shell »
 * (bash répond « command not found ») est pire que celui d'un faux
 * « Jarvis » ponctuel — et « !commande » force toujours bash.
 */
export const SHELL_COMMANDS: ReadonlySet<string> = new Set([
  // builtins bash
  'cd', 'pwd', 'echo', 'printf', 'export', 'set', 'unset', 'alias', 'unalias', 'source', '.', 'exit',
  'logout', 'history', 'clear', 'jobs', 'fg', 'bg', 'wait', 'read', 'test', '[', '[[', ':', 'true',
  'false', 'command', 'exec', 'eval', 'local', 'return', 'break', 'continue', 'shift', 'type',
  'umask', 'ulimit', 'trap', 'getopts',
  // fichiers / texte
  'ls', 'mkdir', 'rmdir', 'touch', 'rm', 'cp', 'mv', 'cat', 'head', 'tail', 'less', 'more', 'wc',
  'sort', 'uniq', 'cut', 'tr', 'tee', 'xargs', 'find', 'locate', 'tree', 'du', 'df', 'stat', 'file',
  'ln', 'chmod', 'chown', 'sed', 'awk', 'grep', 'egrep', 'fgrep', 'rg', 'diff', 'patch', 'strings',
  'xxd', 'hexdump', 'od', 'base64', 'md5sum', 'sha1sum', 'sha256sum', 'cksum', 'nl', 'rev', 'fold',
  'expand', 'unexpand', 'paste', 'join', 'comm', 'csplit', 'split', 'dd', 'shred', 'truncate', 'install',
  // système / processus
  'ps', 'kill', 'killall', 'pkill', 'pgrep', 'pidof', 'top', 'htop', 'free', 'uptime', 'whoami', 'id',
  'hostname', 'uname', 'date', 'cal', 'sleep', 'seq', 'yes', 'watch', 'timeout', 'nice', 'ionice',
  'nohup', 'env', 'printenv', 'which', 'whereis', 'man', 'info', 'help', 'sudo', 'su', 'systemctl',
  'service', 'journalctl', 'dmesg', 'mount', 'umount', 'sync', 'lsblk', 'blkid', 'lsof', 'strace',
  'ltrace', 'vmstat', 'tty', 'stty', 'tput', 'reset', 'reboot', 'shutdown', 'halt', 'poweroff',
  // réseau
  'curl', 'wget', 'ping', 'ssh', 'scp', 'sftp', 'rsync', 'nc', 'ncat', 'netcat', 'telnet', 'ftp',
  'dig', 'nslookup', 'host', 'ip', 'ifconfig', 'netstat', 'ss', 'arp', 'openssl', 'ssh-keygen',
  // dev / archives / données
  'git', 'npm', 'npx', 'node', 'deno', 'bun', 'python', 'python3', 'pip', 'pip3', 'php', 'composer',
  'docker', 'podman', 'kubectl', 'vim', 'vi', 'nvim', 'nano', 'emacs', 'code', 'tar', 'gzip',
  'gunzip', 'zip', 'unzip', '7z', 'java', 'javac', 'go', 'cargo', 'rustc', 'make', 'cmake', 'gcc',
  'g++', 'clang', 'clang++', 'perl', 'ruby', 'jq', 'yq', 'sqlite3', 'mysql', 'psql', 'apt', 'apt-get',
  'dpkg', 'brew', 'pipx', 'uv', 'poetry',
]);

/** Métacaractères qui signent une intention shell, même si le 1er mot est inconnu. */
const SHELL_STRONG_META = /[|<>;`]|\|\||&&|\$\(|\$\{/;

const SHELL_WRAPPERS = new Set(['sudo', 'command', 'exec', 'nohup', 'env', 'time', 'nice', 'stdbuf']);

/**
 * Vrai si le texte ressemble à une commande shell : métacaractères forts,
 * affectation `VAR=…`, invocation par chemin (`./x`, `/usr/bin/ls`), ou
 * premier mot effectif (hors wrappers `sudo`/`command`… et affectations)
 * dans SHELL_COMMANDS. Le langage naturel (« bonjour », « quelle heure
 * est-il ? », « explique-moi… ») rend false → Jarvis.
 */
export function isShellCommandText(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (SHELL_STRONG_META.test(t)) return true;
  const tokens = t.split(/\s+/).map((tok) => tok.replace(/^['"]+|['"]+$/g, ''));
  let i = 0;
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) i++;
  if (i >= tokens.length) return true; // que des affectations : `NOM=Astro`
  // Résout les wrappers : `sudo apt …`, `env FOO=bar ls …`, `command help`.
  for (;;) {
    const tok = tokens[i] ?? '';
    if (!SHELL_WRAPPERS.has(tok)) break;
    i++;
    while (i < tokens.length && (/^-/.test(tokens[i]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]))) i++;
    if (i >= tokens.length) return true; // wrapper seul (`env`, `sudo`) : bash fera son erreur
  }
  const effective = tokens[i] ?? '';
  if (effective.startsWith('./') || effective.startsWith('../') || effective.startsWith('~/') || effective.startsWith('/')) {
    return true;
  }
  const name = effective.split('/').pop() ?? effective;
  return SHELL_COMMANDS.has(name) || SHELL_COMMANDS.has(name.toLowerCase());
}

export type ShellRoute = { target: 'shell'; command: string } | { target: 'jarvis' };

/**
 * Routage d'une ligne du shell de discussion — le cœur du principe
 * « une IA dans ce shell » :
 *  - « !ls » / « $ ls » : bash forcé (hors dialogue Jarvis) ;
 *  - dialogue Jarvis en cours (confirmation, création guidée, clarification)
 *    : tout part à Jarvis (ses réponses « oui », « haute », un titre… ne
 *    sont pas des commandes) — « !… » reste l'échappatoire shell ;
 *  - « shell-reset » : bash (réinitialisation du sandbox) ;
 *  - question (« … ? ») sans métacaractère shell : Jarvis ;
 *  - vraie commande shell (isShellCommandText) : bash ;
 *  - tout le reste (salutations, phrases, questions) : Jarvis, qui répond
 *    à voix haute ET par écrit dans le shell.
 */
export function routeShellText(text: string, opts?: { pendingJarvis?: boolean }): ShellRoute {
  const trimmed = text.trim();
  if (!trimmed) return { target: 'jarvis' };
  if (trimmed !== '!!') {
    const forced = trimmed.match(/^!\s*(\S.*)$/s) ?? trimmed.match(/^\$\s+(\S.*)$/s);
    if (forced) return { target: 'shell', command: forced[1].trim() };
  }
  if (trimmed === 'shell-reset') return { target: 'shell', command: trimmed };
  if (opts?.pendingJarvis) return { target: 'jarvis' };
  if (/[?？]\s*$/.test(trimmed) && !SHELL_STRONG_META.test(trimmed)) return { target: 'jarvis' };
  if (isShellCommandText(trimmed)) return { target: 'shell', command: trimmed };
  return { target: 'jarvis' };
}

/**
 * Transforme une erreur HTTP du shell en ligne de diagnostic actionnable.
 * L'ancien catch générique (« le serveur n'a pas répondu » pour tout :
 * 403 CSRF, 503 tmux/bwrap manquant, 500…) masquait la cause réelle —
 * c'est lui qui a rendu la panne CSRF du 2026-12-13 indiagnostiquable
 * depuis l'interface.
 */
export function describeShellError(err: unknown): string {
  const e = err && typeof err === 'object' ? (err as Partial<HttpErrorResponse>) : null;
  const body =
    e && typeof e.error === 'object' && e.error !== null ? (e.error as Record<string, unknown>) : null;
  const status = e && typeof e.status === 'number' ? e.status : 0;
  const code = typeof body?.['error'] === 'string' ? body['error'] : '';
  const reason = typeof body?.['reason'] === 'string' ? body['reason'] : '';
  if (status === 0) {
    return '# shell : serveur injoignable (backend éteint ou proxy /api coupé ?) — « Jarvis, bilan » / inspect restent là';
  }
  if (status === 503) {
    return `# shell : vrai shell indisponible sur ce serveur (503 ${code || 'SHELL_UNAVAILABLE'}${reason ? ` : ${reason}` : ''}) — tmux/bwrap requis côté backend, repli Merise/Jarvis`;
  }
  if (status === 403) {
    return '# shell : requête refusée (403, jeton CSRF) — recharge la page puis réessaie ; Jarvis/inspect sont locaux';
  }
  return `# shell : le serveur a répondu ${status}${code ? ` (${code})` : ''}${reason ? ` — ${reason}` : ''} (détail : console réseau / logs backend)`;
}

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(-100) : [];
  } catch {
    return [];
  }
}

/**
 * Vrai shell Linux dans le shell de discussion — **en ajout**, rien n'est
 * retiré au comportement existant :
 *  - « Jarvis, … », « inspect ENTITÉ » restent traités avant (composants) ;
 *  - le langage naturel (salutations, questions, phrases) ne passe PAS ici :
 *    `routeShellText` l'envoie à Jarvis, qui répond à voix haute ET par
 *    écrit — l'IA est à disposition dans ce shell. Ici ne passent que les
 *    vraies commandes shell (`!…` les force). Le backend sandboxé
 *    (tmux + bwrap, home dédié par session navigateur) exécute un vrai bash
 *    persistant : cd/export persistants, pipes, redirections, Ctrl+C via le
 *    bouton dédié, sorties longues suivies par scrutation tant que la
 *    commande tourne ;
 *  - si le serveur n'offre pas le shell (503…), `handle()` rend false
 *    après une ligne de diagnostic précise (describeShellError) : le
 *    composant retombe alors sur l'ancien repli HELP, raison visible.
 *
 * Les résultats sont poussés dans `SpatialBus` : desktop, drawer et mobile
 * partagent toujours la même discussion.
 */
@Injectable({ providedIn: 'root' })
export class LinuxShellService {
  private readonly api = inject(ApiService);
  private readonly spatial = inject(SpatialBus);

  /** Prompt réel renvoyé par bash (`user@treeyear:~/chemin$`), `$` au repos. */
  readonly prompt = signal('$');
  readonly cwd = signal('~');
  readonly running = signal(false);

  private shellId: string | null = null;
  private sessionReady = false;
  private sessionInFlight: Promise<boolean> | null = null;
  private lastDiagnostic = '';
  private bannerShown = false;
  private pollToken = 0;
  private history: string[] = loadHistory();
  private historyIndex = -1;
  private historyDraft = '';

  constructor() {
    try {
      this.shellId = localStorage.getItem(ID_KEY);
    } catch {
      this.shellId = null;
    }
  }

  /** Vrai si la commande a été prise en charge par le shell Linux. */
  async handle(command: string): Promise<boolean> {
    const q = command.trim();
    if (!q) return false;
    if (q === 'shell-reset') {
      this.pollToken++;
      this.running.set(false);
      try {
        if (this.shellId) await firstValueFrom(this.api.post('/shell/reset', { shellId: this.shellId }));
      } catch {
        /* session serveur déjà absente : le reset local suffit */
      }
      this.sessionReady = false;
      this.prompt.set('$');
      this.cwd.set('~');
      this.spatial.clearShellLines();
      this.spatial.pushShellLines([`$ ${q}`, '# shell réinitialisé : home sandboxé neuf au prochain lancement', ...SHELL_BANNER_LINES]);
      this.bannerShown = true;
      return true;
    }
    if (!(await this.ensureSession())) return false;

    this.pushHistory(q);
    if (q === 'clear') {
      await this.runRaw(q);
      this.spatial.clearShellLines();
      this.spatial.pushShellLines(['$ clear']);
      return true;
    }
    this.spatial.pushShellLines([`$ ${q}`]);
    await this.runRaw(q);
    return true;
  }

  /** Ctrl+C : interrompt la commande en cours dans le vrai bash. */
  async interrupt(): Promise<void> {
    this.pollToken++;
    this.running.set(false);
    if (!this.shellId || !this.sessionReady) return;
    try {
      const res = await firstValueFrom(this.api.post<LinuxShellResult>('/shell/interrupt', { shellId: this.shellId }));
      this.applyResult(res);
    } catch (err) {
      this.sessionReady = false;
      this.pushDiagnostic(describeShellError(err));
    }
  }

  historyUp(current: string): string | null {
    if (this.historyIndex < 0) this.historyDraft = current;
    const step = shellHistoryStep(this.history, this.historyIndex, 'up', this.historyDraft);
    this.historyIndex = step.index;
    return this.historyIndex >= 0 ? step.value : null;
  }

  historyDown(): string | null {
    if (this.historyIndex < 0) return null;
    const step = shellHistoryStep(this.history, this.historyIndex, 'down', this.historyDraft);
    this.historyIndex = step.index;
    return step.index < 0 ? this.historyDraft : step.value;
  }

  /** Tab : complète le dernier mot ; rend la ligne complétée ou null. */
  async complete(input: string): Promise<string | null> {
    if (!(await this.ensureSession({ announce: false }))) return null;
    try {
      const res = await firstValueFrom(this.api.post<ShellCompleteResponse>('/shell/complete', { shellId: this.shellId, input }));
      const applied = applyShellCompletion(input, res.token ?? '', res.candidates ?? []);
      if (applied.list?.length) this.spatial.pushShellLines(applied.list);
      if (res.cwd) this.cwd.set(res.cwd);
      return applied.input !== input ? applied.input : null;
    } catch {
      return null;
    }
  }

  private pushHistory(command: string): void {
    this.historyIndex = -1;
    this.historyDraft = '';
    this.history = shellHistoryPush(this.history, command);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history));
    } catch {
      /* stockage plein/refusé : l'historique reste en mémoire */
    }
  }

  /** Diagnostic dédupliqué : même panne répétée = une seule ligne. */
  private pushDiagnostic(line: string): void {
    if (line === this.lastDiagnostic) return;
    this.lastDiagnostic = line;
    this.spatial.pushShellLines([line]);
  }

  /**
   * Session vérifiée — dédupliquée si plusieurs appels concurrents (Entrée
   * + Tab). `announce: false` (Tab) : échec silencieux, pas de ligne
   * parasite à chaque touche. En échec explicite (commande tapée), le
   * diagnostic est poussé AVANT le repli HELP du composant : l'utilisateur
   * voit donc la vraie raison (503 tmux manquant, 403 CSRF, backend éteint…)
   */
  private ensureSession(opts?: { announce?: boolean }): Promise<boolean> {
    if (this.sessionReady && this.shellId) return Promise.resolve(true);
    if (this.sessionInFlight) return this.sessionInFlight;
    const job = (async (): Promise<boolean> => {
      try {
        const res = await firstValueFrom(
          this.api.post<ShellSessionResponse>('/shell/session', this.shellId ? { shellId: this.shellId } : {}),
        );
        if (!res?.shellId) return false;
        this.shellId = res.shellId;
        this.sessionReady = true;
        this.lastDiagnostic = '';
        try {
          localStorage.setItem(ID_KEY, res.shellId);
        } catch {
          /* idem : session en mémoire seulement */
        }
        if (res.prompt) this.prompt.set(res.prompt);
        if (res.cwd) this.cwd.set(res.cwd);
        if (!this.bannerShown) {
          this.bannerShown = true;
          this.spatial.pushShellLines([...SHELL_BANNER_LINES]);
        }
        return true;
      } catch (err) {
        this.sessionReady = false;
        if (opts?.announce !== false) this.pushDiagnostic(describeShellError(err));
        return false;
      }
    })();
    this.sessionInFlight = job;
    void job.finally(() => {
      if (this.sessionInFlight === job) this.sessionInFlight = null;
    });
    return job;
  }

  private async runRaw(input: string): Promise<void> {
    if (!this.shellId) return;
    const token = ++this.pollToken;
    this.running.set(true);
    try {
      const res = await firstValueFrom(
        this.api.post<LinuxShellResult>('/shell/run', { shellId: this.shellId, input, waitMs: 3000 }),
      );
      this.applyResult(res);
      if (res.running) await this.pollLoop(token);
      else this.running.set(false);
    } catch (err) {
      this.running.set(false);
      // Surtout pas de sessionReady fantôme : l'ancien code gardait
      // `true` après un échec et chaque commande suivante re-timeoutait
      // sur le même échec muet. La prochaine commande ré-ensure (et le
      // diagnostic exact est affiché une fois).
      this.sessionReady = false;
      this.pushDiagnostic(describeShellError(err));
    }
  }

  private async pollLoop(token: number): Promise<void> {
    for (let i = 0; i < 240 && token === this.pollToken; i++) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      if (token !== this.pollToken || !this.shellId) return;
      try {
        const res = await firstValueFrom(this.api.post<LinuxShellResult>('/shell/capture', { shellId: this.shellId }));
        this.applyResult(res);
        if (!res.running) {
          this.running.set(false);
          return;
        }
      } catch (err) {
        this.running.set(false);
        this.sessionReady = false;
        this.pushDiagnostic(describeShellError(err));
        return;
      }
    }
    if (token === this.pollToken) {
      this.running.set(false);
      this.spatial.pushShellLines(['# shell : commande toujours en cours — Ctrl+C pour interrompre']);
    }
  }

  private applyResult(res: LinuxShellResult): void {
    if (res.prompt) this.prompt.set(res.prompt);
    if (res.cwd) this.cwd.set(res.cwd);
    const lines = (res.lines ?? []).filter((line, idx, all) =>
      !(line.trim() === '' && (idx === 0 || idx === all.length - 1)),
    );
    if (lines.length) this.spatial.pushShellLines(lines);
    if (res.alive === false) {
      this.sessionReady = false;
      this.spatial.pushShellLines(['# shell : session terminée (exit) — la prochaine commande en ouvrira une neuve']);
    }
  }
}
