import {
  Component,
  ElementRef,
  ViewChild,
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
import { DrawerComponent } from '../drawer/drawer.component';
import { TaskBoardComponent } from '../../shared/components/task-board/task-board.component';
import { BgShellComponent } from '../../shared/components/bg-shell/bg-shell.component';
import { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';
import { Task, TaskPriority, TaskStatus } from '../../core/models/models';
import { isJarvisChatCommand } from '../../star-conquest/star-conquest-jarvis';
import { StarConquestJarvisService } from '../../star-conquest/star-conquest-jarvis.service';

@Component({
  selector: 'app-desktop',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DrawerComponent, TaskBoardComponent, BgShellComponent],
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
  private seenSelect = this.spatial.selectTick()?.seq ?? 0;
  private seenOpen = this.spatial.openTick()?.seq ?? 0;

  @ViewChild('shellLog') shellLog?: ElementRef<HTMLDivElement>;

  title = '';
  status: TaskStatus = 'A_FAIRE';
  priority: TaskPriority = 'MOYENNE';
  due_date = '';
  shellInput = '';
  shellLines = signal<string[]>([
    '# Merise shell · TreeYear live',
    '$ inspect SLOT_BLOCK',
    'COD_SLOT · BAND RESURGENCES · reward 1 M4T3R',
    'PillzBit> Un seul bloc. Cinq minutes. Je suis avec toi.',
  ]);

  private readonly entities: Record<string, string> = {
    HELP: 'USER TASK TAG TREEYEAR BAND THEME SLOT_BLOCK FAUCET_CLAIM CHALLENGE LEADERBOARD_CACHE SKUAD LEAGUE GUILD ASSET_3D AUDIO_REDEEM PLAYER_SEED NAME_MIRROR MINOTOR_PREF DISCORD_PUNCH WEEKLY_EXPORT',
    USER: 'COD_USER LIB_PSEUDO EML_EMAIL NBR_M4T3R_BALANCE COD_ROLE COD_AUTH_PROVIDER',
    TASK: 'COD_TASK LIB_TITLE COD_STATUS COD_PRIORITY DAT_DUE TXT_DESCRIPTION FK_USER',
    TAG: 'COD_TAG LIB_NAME · TASK_TAG N-N',
    TREEYEAR: '2027 Europe/Paris 87600 blocs 240/j 5+1',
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

  xpAll(): number {
    const bal = this.auth.user()?.m4t3r_balance ?? this.ty.yearEarned();
    return Math.min(100, Math.round((bal / this.ty.yearTarget) * 1000) / 10);
  }

  xpDay(): number {
    const day = this.auth.user()?.m4t3r_earned_today ?? this.ty.dayScore();
    return Math.min(100, Math.round((day / 240) * 100));
  }

  xpStreak(): number {
    return Math.min(100, Math.round((this.ty.streakScore() / 30) * 100));
  }

  createTask() {
    if (!this.auth.isLoggedIn()) {
      this.drawer.show('auth');
      return;
    }
    if (!this.title.trim()) return;
    this.tasks
      .create({
        title: this.title.trim(),
        status: this.status,
        priority: this.priority,
        due_date: this.due_date || null,
      })
      .subscribe((res) => {
        if (res) {
          this.title = '';
          this.due_date = '';
        }
      });
  }

  openTask(t: Task) {
    this.drawer.show('task-detail', t);
  }

  editTask(t: Task, ev?: Event) {
    ev?.stopPropagation();
    this.drawer.show('task-form', t);
  }

  deleteTask(t: Task, ev?: Event) {
    ev?.stopPropagation();
    if (!confirm(`Supprimer « ${t.title} » ?`)) return;
    this.tasks.remove(t.id).subscribe();
  }

  onShellEnter() {
    const q = this.shellInput.trim();
    if (!q) return;
    this.shellInput = '';

    // « Jarvis, bilan » dans le shell-chat : Jarvis répond dans le shell.
    if (isJarvisChatCommand(q)) {
      this.shellLines.update((lines) => [...lines, `$ ${q}`]);
      this.scrollShell();
      void this.jarvis.hear(q, { speak: false }).then((reply) => {
        if (reply) {
          this.shellLines.update((lines) => [...lines, `Jarvis> ${reply}`]);
        }
        this.scrollShell();
      });
      return;
    }

    const key = q.replace(/^inspect\s+/i, '').toUpperCase();
    const resp = this.entities[key] || this.entities['HELP'];
    this.shellLines.update((lines) => [...lines, `$ ${q}`, resp]);
    this.scrollShell();
  }

  private scrollShell(): void {
    queueMicrotask(() => {
      const el = this.shellLog?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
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
    this.shellLines.update((lines) => [
      ...lines,
      `$ spatial ${node.id}`,
      `${node.label} · ${node.meta}`,
    ]);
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
