import { AfterViewInit, Component, HostListener, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';
import { TreeYearService } from '../../core/services/treeyear.service';
import { DrawerService, DrawerEdge } from '../../core/services/drawer.service';
import { SpatialBus } from '../../core/services/spatial-bus.service';
import { DrawerComponent } from '../drawer/drawer.component';
import { BgShellComponent } from '../../shared/components/bg-shell/bg-shell.component';
import { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';
import { Task, TaskPriority } from '../../core/models/models';

@Component({
  selector: 'app-mobile',
  standalone: true,
  imports: [CommonModule, RouterLink, DrawerComponent, BgShellComponent],
  templateUrl: './mobile.component.html',
  styleUrl: './mobile.component.css',
})
export class MobileComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  readonly drawer = inject(DrawerService);
  private readonly spatial = inject(SpatialBus);
  private seenOpen = this.spatial.openTick()?.seq ?? 0;

  readonly dockActive = signal<'apply' | 'claim' | 'skuad' | 'export' | 'more'>('apply');
  readonly framed = signal(false);

  constructor() {
    // Login post-mount (préface beside) : recharger les tâches à l'ouverture de session.
    effect(() => {
      if (this.auth.isLoggedIn()) this.tasks.load().subscribe();
    });
    effect(() => {
      const tick = this.spatial.openTick();
      if (!tick || tick.seq === this.seenOpen) return;
      this.seenOpen = tick.seq;
      this.onSpatialOpen(tick.node);
    });
    this.syncFrame();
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

  ngAfterViewInit() {
    this.syncFrame();
  }

  @HostListener('window:resize')
  onResize() {
    this.syncFrame();
  }

  private syncFrame() {
    if (typeof window === 'undefined') return;
    this.framed.set(window.innerWidth >= 480);
  }

  open(id: Parameters<DrawerService['show']>[0], edge: DrawerEdge, task?: Task | null) {
    if (!this.auth.isLoggedIn() && id !== 'auth' && id !== 'settings' && id !== 'shell') {
      this.drawer.show('auth', null, 'top');
      return;
    }
    this.drawer.show(id, task ?? null, edge);
  }

  /** S02 Auth top */
  openAuth() {
    this.drawer.show('auth', null, 'top');
  }

  /** Championship drawer — challenge panel holds LB context */
  openLeaderboard() {
    this.ty.loadChampionship();
    this.open('challenge', 'end');
  }

  /** S03 Tasks list start */
  openTasks() {
    this.open('task-list', 'start');
  }

  /** S04 Task detail bottom */
  openTask(t: Task) {
    this.open('task-detail', 'bottom', t);
  }

  /** S07 Challenge end */
  openChallenge() {
    this.dockActive.set('more');
    this.open('challenge', 'end');
  }

  /** S05 Shell / PillzBit top */
  openShell() {
    this.open('shell', 'top');
  }

  /** S10 Slot HUD bottom */
  openSlot() {
    this.open('slot', 'bottom');
  }

  /** S09 Settings end */
  openSettings() {
    this.open('settings', 'end');
  }

  /** S09 Export top */
  openExport() {
    this.open('export', 'top');
  }

  onSpatialOpen(node: SpatialNode) {
    if (node.kind === 'jarvis') {
      return;
    }
    if (node.kind === 'minotor') {
      this.open('apply', 'bottom');
      return;
    }
    if (node.kind === 'ring') {
      this.quickClaim();
      return;
    }
    this.open('slot', 'bottom');
  }

  dock(action: 'apply' | 'claim' | 'skuad' | 'export' | 'more') {
    this.dockActive.set(action);
    switch (action) {
      case 'apply':
        this.open('apply', 'bottom');
        break;
      case 'claim':
        this.open('claim', 'bottom');
        break;
      case 'skuad':
        this.open('skuad', 'start');
        break;
      case 'export':
        this.open('export', 'top');
        break;
      case 'more':
        this.open('settings', 'end');
        break;
    }
  }

  quickClaim() {
    if (!this.auth.isLoggedIn()) {
      this.openAuth();
      return;
    }
    const slot = this.ty.claimableSlot();
    if (!slot) {
      this.ty.showToast('Aucun slot claimable');
      this.open('claim', 'bottom');
      return;
    }
    this.ty.claim(slot.id).subscribe((res) => {
      if (res && 'balance' in res) this.auth.setBalance(res.balance);
    });
  }

  priorityClass(p: TaskPriority) {
    if (p === 'HAUTE') return 'b-haute';
    if (p === 'MOYENNE') return 'b-moy';
    return 'b-ok';
  }

  peekTasks(): Task[] {
    return this.tasks.filtered().slice(0, 3);
  }

  lbAll(): number {
    return this.auth.user()?.m4t3r_balance ?? this.ty.leaderboard()[0]?.score ?? 0;
  }

  lbDay(): number {
    return this.auth.user()?.m4t3r_earned_today ?? 0;
  }

  versusOpponent(): string {
    const c = this.ty.challenges()[0];
    const opp = c?.['opponent_pseudo'] ?? c?.['opponent'];
    return typeof opp === 'string' && opp ? opp : 'Rutkarf';
  }

  versusStatus(): string {
    const c = this.ty.challenges()[0];
    const st = c?.['status'];
    return typeof st === 'string' && st ? st : 'ADMIN';
  }
}
