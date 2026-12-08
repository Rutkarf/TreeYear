import {
  Component,
  ElementRef,
  ViewChild,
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
import { DrawerComponent } from '../drawer/drawer.component';
import {
  StairsCanvasComponent,
  SpatialNode,
} from '../../shared/components/stairs-canvas/stairs-canvas.component';
import { Task, TaskPriority, TaskStatus } from '../../core/models/models';

@Component({
  selector: 'app-desktop',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DrawerComponent, StairsCanvasComponent],
  templateUrl: './desktop.component.html',
  styleUrl: './desktop.component.css',
})
export class DesktopComponent {
  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  readonly drawer = inject(DrawerService);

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
    'minotOR> Un seul bloc. Cinq minutes. Je suis avec toi.',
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

  setFilter(f: 'ALL' | TaskStatus) {
    this.tasks.filter.set(f);
  }

  openTask(t: Task) {
    this.drawer.show('task-detail', t);
  }

  editTask(t: Task, ev: Event) {
    ev.stopPropagation();
    this.drawer.show('task-form', t);
  }

  deleteTask(t: Task, ev: Event) {
    ev.stopPropagation();
    if (!confirm(`Supprimer « ${t.title} » ?`)) return;
    this.tasks.remove(t.id).subscribe();
  }

  priorityClass(p: TaskPriority) {
    if (p === 'HAUTE') return 'b-haute';
    if (p === 'MOYENNE') return 'b-moy';
    return 'b-ok';
  }

  onShellEnter() {
    const q = this.shellInput.trim();
    if (!q) return;
    const key = q.replace(/^inspect\s+/i, '').toUpperCase();
    const resp = this.entities[key] || this.entities['HELP'];
    this.shellLines.update((lines) => [...lines, `$ ${q}`, resp]);
    this.shellInput = '';
    queueMicrotask(() => {
      const el = this.shellLog?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  footer(action: string) {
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
