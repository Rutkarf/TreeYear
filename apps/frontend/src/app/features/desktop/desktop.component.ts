import {
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';
import { TreeYearService } from '../../core/services/treeyear.service';
import { DrawerService } from '../../core/services/drawer.service';
import { SpatialBus } from '../../core/services/spatial-bus.service';
import { LinuxShellService, routeShellText } from '../../core/services/linux-shell.service';
import { DrawerComponent } from '../drawer/drawer.component';
import { BgShellComponent } from '../../shared/components/bg-shell/bg-shell.component';
import { DynamicBarComponent } from '../../shared/components/dynamic-bar/dynamic-bar.component';
import { DynamicBarToggleComponent } from '../../shared/components/dynamic-bar/dynamic-bar-toggle.component';
import { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';
import { isJarvisChatCommand } from '../../star-conquest/star-conquest-jarvis';
import { StarConquestJarvisService } from '../../star-conquest/star-conquest-jarvis.service';

@Component({
  selector: 'app-desktop',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    DrawerComponent,
    BgShellComponent,
    DynamicBarComponent,
    DynamicBarToggleComponent,
  ],
  templateUrl: './desktop.component.html',
  styleUrl: './desktop.component.css',
})
export class DesktopComponent {
  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  readonly drawer = inject(DrawerService);
  private readonly jarvis = inject(StarConquestJarvisService);
  private readonly spatial = inject(SpatialBus);
  readonly linuxShell = inject(LinuxShellService);
  private seenSelect = this.spatial.selectTick()?.seq ?? 0;
  private seenOpen = this.spatial.openTick()?.seq ?? 0;
  private seenInspect = this.spatial.inspectTick()?.seq ?? 0;

  @ViewChild('shellLog') shellLog?: ElementRef<HTMLDivElement>;

  shellInput = '';
  /** Barre dynamique du panneau Shell : repliée, elle affiche prompt + compteurs. */
  readonly shellCollapsed = signal(false);
  readonly jarvisSpeaking = computed(() => this.jarvis.state() === 'speaking');
  jarvisSilence(): void {
    this.jarvis.cancelSpeech();
  }
  jarvisRepeat(): void {
    const reply = this.jarvis.lastReply();
    if (reply) this.jarvis.speakText(reply, { display: false });
  }
  /** Historique Shell unique (SpatialBus) — partagé avec le drawer. */
  readonly shellLines = this.spatial.shellLines;

  private readonly entities: Record<string, string> = {
    HELP: 'USER TASK TAG TREEYEAR BAND THEME SLOT_BLOCK FAUCET_CLAIM CHALLENGE LEADERBOARD_CACHE SKUAD LEAGUE GUILD ASSET_3D AUDIO_REDEEM PLAYER_SEED NAME_MIRROR MINOTOR_PREF DISCORD_PUNCH WEEKLY_EXPORT',
    USER: 'COD_USER LIB_PSEUDO EML_EMAIL NBR_M4T3R_BALANCE COD_ROLE COD_AUTH_PROVIDER',
    TASK: 'COD_TASK LIB_TITLE COD_STATUS COD_PRIORITY DAT_DUE TXT_DESCRIPTION FK_USER',
    TAG: 'COD_TAG LIB_NAME · TASK_TAG N-N',
    TREEYEAR: '2027 Europe/Paris 105120 blocs 288/j 5mn',
    BAND: 'SLEEP FOCUS DEEP CREATE SOCIAL LEARN PERSO',
    THEME: 'COD_THEME LIB_LABEL',
    SLOT_BLOCK: 'COD_SLOT COD_BAND NBR_BLOCK_INDEX COD_SLOT_STATUS NBR_REWARD_M4T3R=1',
    FAUCET_CLAIM: 'FK_SLOT UNIQUE amount=1 tax_bp=500',
    CHALLENGE: 'NBR_WAGER 1-100 FK_CHALLENGER FK_OPPONENT',
    LEADERBOARD_CACHE: 'all_time day_24h streak',
    SKUAD: 'LIB_NAME SKUAD_MEMBER TREASURY',
    LEAGUE: 'LIB_NAME LEAGUE_MEMBER',
    GUILD: 'HolloR4V3nation',
    ASSET_3D: 'GLTF/STL ×10',
    AUDIO_REDEEM: 'M4T3R redeem',
    PLAYER_SEED: 'pseudo pool 26',
    NAME_MIRROR: 'logical_name → target_url',
    MINOTOR_PREF: 'tone safe_kind weekly_sun_20h',
    DISCORD_PUNCH: 'HELLO_1242 BYE_1800',
    WEEKLY_EXPORT: 'CSV|JSON|DOCX|PPTX',
  };

  constructor() {
    // Login post-mount (préface beside) : recharger les tâches quand la
    // session s'ouvre, sinon le board reste vide jusqu'au rechargement.
    effect(() => {
      if (this.auth.isLoggedIn()) this.tasks.load().subscribe();
    });
    effect(() => {
      const tick = this.spatial.selectTick();
      if (!tick || tick.seq === this.seenSelect) return;
      this.seenSelect = tick.seq;
      this.onSpatialSelect(tick.node);
    });
    effect(() => {
      const tick = this.spatial.openTick();
      if (!tick || tick.seq === this.seenOpen) return;
      this.seenOpen = tick.seq;
      this.onSpatialOpen(tick.node);
    });
    // Toute nouvelle ligne du Shell unique (dialogue PillzBot, Jarvis parlé, tapé) : auto-scroll.
    effect(() => {
      void this.spatial.shellLines();
      this.scrollShell();
    });
    // Jarvis « inspecte X » : réponse Merise dans le Shell unique.
    effect(() => {
      const tick = this.spatial.inspectTick();
      if (!tick || tick.seq === this.seenInspect) return;
      this.seenInspect = tick.seq;
      const resp = this.entities[tick.entity.toUpperCase()] || this.entities['HELP'];
      this.spatial.pushShellLines([`$ inspect ${tick.entity}`, resp]);
    });
    this.auth.refresh().subscribe((res) => {
      this.ty.loadCatalog();
      if (res) {
        this.tasks.load().subscribe();
        this.ty.loadSlots().subscribe();
        this.ty.loadCurrent().subscribe();
        this.ty.loadSkuads().subscribe();
        this.ty.loadChallenges().subscribe();
        this.ty.loadMinotorPrefs().subscribe();
      }
    });
  }

  onShellEnter() {
    const q = this.shellInput.trim();
    if (!q) return;
    this.shellInput = '';

    // « Jarvis, bilan » dans le shell-chat : Jarvis répond à voix haute ET
    // dans le shell (affichage via SpatialBus, aucun doublon manuel ici).
    if (isJarvisChatCommand(q)) {
      this.spatial.pushShellLines([`$ ${q}`]);
      this.scrollShell();
      void this.jarvis.hear(q).then(() => this.scrollShell());
      return;
    }

    const key = q.replace(/^inspect\s+/i, '').toUpperCase();
    const resp = this.entities[key];
    if (resp) {
      this.spatial.pushShellLines([`$ ${q}`, resp]);
      this.scrollShell();
      return;
    }

    // « inspect X » inconnu : ancien repli HELP, inchangé.
    if (/^inspect(\s|$)/i.test(q)) {
      this.spatial.pushShellLines([`$ ${q}`, this.entities['HELP']]);
      this.scrollShell();
      return;
    }

    // Langage naturel (salutations, questions, phrases) → Jarvis répond à
    // voix haute ET par écrit dans le shell : l'IA est à disposition ici
    // même. Seules les vraies commandes partent au bash sandboxé
    // (`!ls` force bash ; un dialogue Jarvis en cours capte ses réponses).
    const route = routeShellText(q, { pendingJarvis: this.jarvis.pendingDialog() !== null });
    if (route.target === 'jarvis') {
      this.spatial.pushShellLines([`$ ${q}`]);
      this.scrollShell();
      void this.jarvis.hear(q).then(() => this.scrollShell());
      return;
    }

    // Vrai shell Linux (bash sandboxé persistant). Si le serveur ne
    // l'offre pas, ancien repli HELP.
    void this.linuxShell.handle(route.command).then((handled) => {
      if (!handled) this.spatial.pushShellLines([`$ ${q}`, this.entities['HELP']]);
      this.scrollShell();
    });
  }

  /** Flèches/PageUp/PageDown/Home/End sur le panneau (hors saisie) : font
   *  défiler la sortie du chat — roulette souris et tactile natifs aussi
   *  (overflow-y auto + touch-action pan-y sur .shell-body). Dans l'input,
   *  ↑/↓ restent l'historique (onShellKey). */
  onShellScrollKey(ev: KeyboardEvent): void {
    const target = ev.target as HTMLElement;
    if (target.closest('input, textarea, select')) return;
    const body = this.shellLog?.nativeElement;
    if (!body) return;
    const step = 56;
    switch (ev.key) {
      case 'ArrowDown':
        body.scrollTop += step;
        ev.preventDefault();
        break;
      case 'ArrowUp':
        body.scrollTop -= step;
        ev.preventDefault();
        break;
      case 'PageDown':
        body.scrollTop += body.clientHeight;
        ev.preventDefault();
        break;
      case 'PageUp':
        body.scrollTop -= body.clientHeight;
        ev.preventDefault();
        break;
      case 'Home':
        body.scrollTop = 0;
        ev.preventDefault();
        break;
      case 'End':
        body.scrollTop = body.scrollHeight;
        ev.preventDefault();
        break;
    }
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
      void this.linuxShell.handle('clear').then(() => this.scrollShell());
    }
  }

  private scrollShell(): void {
    queueMicrotask(() => {
      const el = this.shellLog?.nativeElement;
      if (!el) return;
      // Ne colle au bas que si on y est déjà (lecture d'historique tranquille
      // avec clavier/tactile/roulette cassée : pas d'arrachage à chaque ligne).
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      if (nearBottom) el.scrollTop = el.scrollHeight;
    });
  }

  navAction(action: string) {
    if (!this.auth.isLoggedIn() && action !== 'auth') {
      this.drawer.show('auth');
      return;
    }
    switch (action) {
      case 'apply':
        this.drawer.show('apply');
        break;
      case 'claim':
        this.drawer.show('claim');
        break;
      case 'skuad':
        this.drawer.show('skuad');
        break;
      case 'export':
        this.drawer.show('export');
        break;
      case 'challenge':
        this.drawer.show('challenge');
        break;
      case 'slot':
        this.drawer.show('slot');
        break;
      case 'auth':
        this.drawer.show('auth');
        break;
      case 'settings':
        this.drawer.show('settings');
        break;
      case 'shell':
        this.drawer.show('shell');
        break;
      case 'task-list':
        this.drawer.show('task-list');
        break;
      default:
        this.drawer.show('export');
    }
  }

  onSpatialOpen(node: SpatialNode) {
    if (node.kind === 'jarvis') {
      return;
    }
    if (node.kind === 'minotor') {
      this.drawer.show('apply');
      return;
    }
    if (node.kind === 'ring') {
      this.quickClaim();
      return;
    }
    this.drawer.show('slot');
  }

  onSpatialSelect(node: SpatialNode) {
    // Le contenu part en `$ dialogue` via SpatialBus.say() (bulle verbale
    // PillzBot) — pas de doublon ici. `node` gardé pour le tick/future trace.
    void node;
  }

  quickClaim() {
    if (!this.auth.isLoggedIn()) {
      this.drawer.show('auth');
      return;
    }
    const slot = this.ty.claimableSlot();
    if (!slot) {
      this.ty.showToast('Aucun slot claimable');
      this.drawer.show('claim');
      return;
    }
    this.ty.claim(slot.id).subscribe((res) => {
      if (res && 'balance' in res) this.auth.setBalance(res.balance);
    });
  }
}
