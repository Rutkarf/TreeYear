import { Component, ElementRef, HostListener, ViewChild, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DrawerService } from '../../core/services/drawer.service';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';
import { TreeYearService } from '../../core/services/treeyear.service';
import { AudioService } from '../../core/services/audio.service';
import { Task, TaskPriority, TaskStatus } from '../../core/models/models';
import { TaskBoardComponent } from '../../shared/components/task-board/task-board.component';
import { DragTiltDirective } from '../../core/directives/drag-tilt.directive';
import { SpatialBus } from '../../core/services/spatial-bus.service';
import { LinuxShellService, routeShellText } from '../../core/services/linux-shell.service';
import { isJarvisChatCommand } from '../../star-conquest/star-conquest-jarvis';
import { StarConquestJarvisService } from '../../star-conquest/star-conquest-jarvis.service';

@Component({
  selector: 'app-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, TaskBoardComponent, DragTiltDirective, RouterLink],
  templateUrl: './drawer.component.html',
  styleUrl: './drawer.component.css',
})
export class DrawerComponent {
  readonly drawer = inject(DrawerService);
  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  readonly audio = inject(AudioService);
  private readonly jarvis = inject(StarConquestJarvisService);
  readonly jarvisUi = this.jarvis.uiSettings;
  readonly jarvisMuted = this.jarvis.muted;
  readonly jarvisState = this.jarvis.state;
  readonly jarvisVoices = this.jarvis.voiceOptions;

  toggleJarvisMute(): void {
    this.jarvis.setMuted(!this.jarvis.muted());
  }
  setJarvisVerbosity(v: string): void {
    this.jarvis.setUiSettings({ verbosity: v === 'short' ? 'short' : 'detailed' });
  }
  setJarvisRate(v: string): void {
    this.jarvis.setUiSettings({ rateScale: Number(v) || 1 });
  }
  setJarvisVoice(v: string): void {
    this.jarvis.setUiSettings({ voiceName: v || null });
  }
  setJarvisShellScale(v: string): void {
    this.jarvis.setUiSettings({ shellScale: Number(v) || 1 });
  }
  toggleJarvisProactive(): void {
    this.jarvis.setUiSettings({ proactive: !this.jarvis.uiSettings().proactive });
  }
  toggleJarvisLlm(): void {
    this.jarvis.setUiSettings({ llmEnabled: !this.jarvis.uiSettings().llmEnabled });
  }
  forgetJarvis(): void {
    this.jarvis.forgetEverything();
    this.jarvis.speakText('Mémoire Jarvis effacée, monsieur.');
  }
  private readonly spatial = inject(SpatialBus);
  readonly linuxShell = inject(LinuxShellService);

  @ViewChild('panel') panelRef?: ElementRef<HTMLElement>;
  @ViewChild('shellLog') shellLog?: ElementRef<HTMLDivElement>;

  constructor() {
    effect(() => {
      const id = this.drawer.open();
      if (id === 'task-form') this.openCreate();
      if (id === 'task-list' || id === 'task-form') this.tasks.load().subscribe();
      if (id === 'skuad') {
        this.ty.loadSkuads().subscribe();
        this.ty.loadLeagues().subscribe();
      }
      if (id === 'slot' || id === 'apply' || id === 'claim') {
        this.ty.loadSlots().subscribe();
        this.ty.loadCurrent().subscribe();
        this.ty.loadBands().subscribe();
        this.ty.loadThemes().subscribe();
      }
      if (id === 'challenge') this.ty.loadChallenges().subscribe();
      if (id === 'export' || id === 'settings') {
        this.ty.loadAssets().subscribe();
        this.ty.loadSeeds().subscribe();
        this.ty.loadMirrors().subscribe();
        this.ty.loadMinotorPrefs().subscribe();
        this.ty.loadBands().subscribe();
        this.ty.loadThemes().subscribe();
      }
      if (id === 'shell') this.ty.loadMinotorPrefs().subscribe();
      if (id === 'auth') this.ty.loadLeaderboard().subscribe();
      if (id) {
        queueMicrotask(() => this.focusPanel());
      }
    });
    // Toute nouvelle ligne du Shell unique : auto-scroll du corps du Shell drawer.
    effect(() => {
      void this.spatial.shellLines();
      queueMicrotask(() => {
        const el = this.shellLog?.nativeElement;
        if (el) el.scrollTop = el.scrollHeight;
      });
    });
  }

  @HostListener('document:keydown', ['$event'])
  onDocKey(ev: KeyboardEvent) {
    if (!this.drawer.open()) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      this.drawer.close();
      return;
    }
    if (ev.key !== 'Tab' || !this.panelRef?.nativeElement) return;
    const focusables = this.focusables();
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (ev.shiftKey && active === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && active === last) {
      ev.preventDefault();
      first.focus();
    }
  }

  private focusPanel() {
    const el = this.panelRef?.nativeElement;
    if (!el) return;
    const first = this.focusables()[0] ?? el;
    first.focus();
  }

  private focusables(): HTMLElement[] {
    const root = this.panelRef?.nativeElement;
    if (!root) return [];
    return Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((n) => !n.hasAttribute('disabled') && n.offsetParent !== null);
  }

  mode: 'login' | 'register' = 'login';
  email = 'demo@resurgences.local';
  password = 'DemoResurgences2027!';
  pseudo = 'demo_player';

  title = '';
  status: TaskStatus = 'A_FAIRE';
  priority: TaskPriority = 'MOYENNE';
  due_date = '';
  description = '';

  wager = 10;
  skuadName = '';
  shellInput = '';
  /** Historique Shell unique (SpatialBus) — partagé avec le desktop. */
  readonly shellLines = this.spatial.shellLines;

  private readonly entities: Record<string, string> = {
    HELP: 'USER TASK TAG SESSION LOGIN_ATTEMPT TREEYEAR BAND THEME SLOT_BLOCK FAUCET_CLAIM CHALLENGE LEADERBOARD_CACHE SKUAD LEAGUE GUILD ASSET_3D AUDIO_REDEEM PLAYER_SEED NAME_MIRROR MINOTOR_PREF DISCORD_PUNCH WEEKLY_EXPORT',
    USER: 'COD_USER LIB_PSEUDO EML_EMAIL NBR_M4T3R_BALANCE COD_ROLE COD_AUTH_PROVIDER COD_AVATAR_* BOL_DEMO',
    TASK: 'COD_TASK LIB_TITLE COD_STATUS COD_PRIORITY DAT_DUE TXT_DESCRIPTION FK_USER RG07/RG12/RG13',
    TAG: 'COD_TAG LIB_NAME FK_USER · TASK_TAG N-N',
    SESSION: 'COD_SESSION FK_USER DAT_EXPIRES COD_CSRF RG02',
    LOGIN_ATTEMPT: 'EML_TRIED COD_IP BOL_SUCCESS DAT_ATTEMPT rate-limit',
    TREEYEAR: 'NBR_YEAR=2027 COD_TZ=Europe/Paris NBR_SLOT_TOTAL=105120 NBR_SLOTS_DAY=288 5mn',
    SLOT_BLOCK: 'COD_SLOT COD_BAND NBR_BLOCK_INDEX COD_SLOT_STATUS NBR_REWARD_M4T3R=1 FAUCET R4V3chain',
    FAUCET_CLAIM: 'FK_SLOT UNIQUE amount=1 tax_bp=500 idempotent',
    CHALLENGE: 'NBR_WAGER 1-100 FK_CHALLENGER FK_OPPONENT metric slots_done',
    LEADERBOARD_CACHE: 'scope all_time|day_24h|streak score pseudo',
    BAND: 'COD_BAND SLEEP FOCUS DEEP CREATE SOCIAL LEARN PERSO',
    THEME: 'COD_THEME LIB_LABEL band_default',
    SKUAD: 'COD_SKUAD LIB_NAME FK_OWNER SKUAD_MEMBER SKUAD_TREASURY_LEDGER',
    LEAGUE: 'COD_LEAGUE LIB_NAME LEAGUE_MEMBER',
    GUILD: 'GUILD_MEMBER guild_name=HolloR4V3nation',
    ASSET_3D: 'COD_ASSET usable GLTF/STL ×10 marche_escalier',
    AUDIO_REDEEM: 'COD_REDEEM M4T3R cost claimable',
    MINOTOR_PREF: 'tone safe_kind weekly_sun_20h silhouette',
    PLAYER_SEED: 'pseudo pool 26 Admin=Rutkarf',
    NAME_MIRROR: 'logical_name → target_url active',
    DISCORD_PUNCH: 'HELLO_1242 BYE_1800 punch messages',
    WEEKLY_EXPORT: 'CSV|JSON|DOCX|PPTX week_start',
  };

  submitAuth() {
    const obs =
      this.mode === 'login'
        ? this.auth.login(this.email, this.password)
        : this.auth.register(this.pseudo, this.email, this.password);
    obs.subscribe((res) => {
      if (res) {
        this.tasks.load().subscribe();
        this.ty.loadSlots().subscribe();
        this.ty.loadCurrent().subscribe();
        this.ty.loadCatalog();
        this.drawer.close();
      }
    });
  }

  logout() {
    this.auth.logout().subscribe(() => this.drawer.close());
  }

  deleteAccount() {
    if (!confirm('Supprimer définitivement ton compte et toutes tes données ? Cette action est irréversible.')) return;
    this.auth.deleteAccount().subscribe(() => this.drawer.close());
  }

  openCreate() {
    const t = this.drawer.taskContext();
    if (t) {
      this.title = t.title;
      this.status = t.status;
      this.priority = t.priority;
      this.due_date = t.due_date || '';
      this.description = t.description || '';
    } else {
      this.title = '';
      this.status = 'A_FAIRE';
      this.priority = 'MOYENNE';
      this.due_date = '';
      this.description = '';
    }
  }

  openTask(t: Task) {
    this.drawer.show('task-detail', t, this.drawer.edge());
  }

  editTask(t: Task) {
    this.drawer.show('task-form', t, this.drawer.edge());
  }

  newTask() {
    this.drawer.show('task-form', null, this.drawer.edge());
  }

  saveTask() {
    if (!this.auth.isLoggedIn()) {
      this.drawer.show('auth', null, 'top');
      return;
    }
    const ctx = this.drawer.taskContext();
    const payload = {
      title: this.title,
      status: this.status,
      priority: this.priority,
      due_date: this.due_date || null,
      description: this.description || null,
    };
    const obs = ctx ? this.tasks.update(ctx.id, payload) : this.tasks.create(payload);
    obs.subscribe((res) => {
      if (res) this.drawer.show('task-list', null, this.drawer.edge() === 'center' ? 'start' : this.drawer.edge());
    });
  }

  deleteTask() {
    const t = this.drawer.taskContext();
    if (!t) return;
    this.deleteFromBoard(t, true);
  }

  deleteFromBoard(t: Task, backToList = false) {
    if (!confirm(`Supprimer « ${t.title} » ?`)) return;
    this.tasks.remove(t.id).subscribe((res) => {
      if (res && backToList) {
        this.drawer.show('task-list', null, this.drawer.edge() === 'center' ? 'start' : this.drawer.edge());
      }
    });
  }

  priorityClass(p: TaskPriority) {
    if (p === 'HAUTE') return 'b-haute';
    if (p === 'MOYENNE') return 'b-moy';
    return 'b-ok';
  }

  doApply() {
    const slot = this.ty.currentSlot();
    if (!slot) {
      this.ty.showToast('Aucun slot courant');
      return;
    }
    this.ty.apply(slot.id).subscribe((applied) => {
      if (!applied) return;
      this.ty.start(slot.id).subscribe();
    });
  }

  doComplete() {
    const slot = this.ty.currentSlot();
    if (!slot) return;
    this.ty.complete(slot.id).subscribe();
  }

  doSkip() {
    const slot = this.ty.currentSlot();
    if (!slot) return;
    this.ty.skip(slot.id).subscribe();
  }

  doClaim() {
    const slot = this.ty.claimableSlot();
    if (!slot) {
      this.ty.showToast('Aucun slot claimable');
      return;
    }
    this.ty.claim(slot.id).subscribe((res) => {
      if (res && 'balance' in res) {
        this.auth.setBalance(res.balance);
        if (!res.idempotent) this.audio.playRedeem();
      }
      this.drawer.close();
    });
  }

  acceptChallenge(id: unknown) {
    const n = Number(id);
    if (!n) return;
    this.ty.acceptChallenge(n).subscribe((res) => {
      if (res && 'balance' in (res as object)) {
        const bal = (res as { balance?: number }).balance;
        if (typeof bal === 'number') this.auth.setBalance(bal);
      }
    });
  }

  resolveChallenge(id: unknown) {
    const n = Number(id);
    if (!n) return;
    this.ty.resolveChallenge(n).subscribe();
  }

  doChallenge() {
    this.ty.challenge(this.wager).subscribe((res) => {
      if (res) {
        this.ty.showToast('Challenge OPEN vs Rutkarf');
        this.drawer.close();
      }
    });
  }

  joinGuild() {
    this.ty.joinGuild().subscribe();
  }

  createSkuad() {
    if (!this.skuadName.trim()) return;
    this.ty.createSkuad(this.skuadName.trim()).subscribe((res) => {
      if (res) this.skuadName = '';
    });
  }

  joinLeague(id: unknown) {
    const n = Number(id);
    if (!n) return;
    this.ty.joinLeague(n).subscribe();
  }

  export(fmt: 'json' | 'csv') {
    this.ty.exportWeekly(fmt).subscribe();
  }

  openChallenge() {
    this.drawer.show('challenge', null, 'end');
  }

  openShell() {
    this.drawer.show('shell', null, 'top');
  }

  openSettings() {
    this.drawer.show('settings', null, 'end');
  }

  onShellEnter() {
    const q = this.shellInput.trim();
    if (!q) return;
    this.shellInput = '';

    // « Jarvis, bilan » dans le shell-chat du drawer : Jarvis répond à voix
    // haute ET dans le shell (affichage via SpatialBus, aucun doublon manuel).
    if (isJarvisChatCommand(q)) {
      this.spatial.pushShellLines([`$ ${q}`]);
      void this.jarvis.hear(q);
      return;
    }

    const key = q.replace(/^inspect\s+/i, '').toUpperCase();
    const resp = this.entities[key];
    if (resp) {
      this.spatial.pushShellLines([`$ ${q}`, resp]);
      return;
    }

    // « inspect X » inconnu : ancien repli HELP, inchangé.
    if (/^inspect(\s|$)/i.test(q)) {
      this.spatial.pushShellLines([`$ ${q}`, this.entities['HELP']]);
      return;
    }

    // Langage naturel (salutations, questions, phrases) → Jarvis répond à
    // voix haute ET par écrit dans le shell : l'IA est à disposition ici
    // même. Seules les vraies commandes partent au bash sandboxé
    // (`!ls` force bash ; un dialogue Jarvis en cours capte ses réponses).
    const route = routeShellText(q, { pendingJarvis: this.jarvis.pendingDialog() !== null });
    if (route.target === 'jarvis') {
      this.spatial.pushShellLines([`$ ${q}`]);
      void this.jarvis.hear(q);
      return;
    }

    // Vrai shell Linux (bash sandboxé persistant). Si le serveur ne
    // l'offre pas, ancien repli HELP.
    void this.linuxShell.handle(route.command).then((handled) => {
      if (!handled) this.spatial.pushShellLines([`$ ${q}`, this.entities['HELP']]);
    });
  }

  /** Touches du vrai shell : ↑/↓ historique, Tab complétion, Ctrl+C, Ctrl+L. */
  onShellKey(ev: KeyboardEvent) {
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      const h = this.linuxShell.historyUp(this.shellInput);
      if (h !== null) this.shellInput = h;
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      const h = this.linuxShell.historyDown();
      if (h !== null) this.shellInput = h;
    } else if (ev.key === 'Tab') {
      ev.preventDefault();
      void this.linuxShell.complete(this.shellInput).then((completed) => {
        if (completed !== null) this.shellInput = completed;
      });
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'c' && this.linuxShell.running()) {
      ev.preventDefault();
      void this.linuxShell.interrupt();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'l') {
      ev.preventDefault();
      void this.linuxShell.handle('clear');
    }
  }
}
