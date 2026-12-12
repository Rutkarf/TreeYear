import { Component, HostListener, effect, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DrawerService } from '../../../core/services/drawer.service';
import { TasksService } from '../../../core/services/tasks.service';
import { SpatialBus } from '../../../core/services/spatial-bus.service';
import { Task, TaskPriority, TaskStatus } from '../../../core/models/models';
import { BlockHistory, blockHistory } from '../../minute-block';

export type TaskView = 'liste' | 'tableau' | 'kanban';

const VIEW_KEY = 'ty-task-view';
const STATUSES: TaskStatus[] = ['A_FAIRE', 'EN_COURS', 'TERMINE'];

function storedView(): TaskView {
  try {
    const value = localStorage.getItem(VIEW_KEY);
    if (value === 'liste' || value === 'tableau' || value === 'kanban') return value;
  } catch {
    /* navigation privée */
  }
  return 'kanban';
}

@Component({
  selector: 'app-task-board',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task-board.component.html',
  styleUrl: './task-board.component.css',
})
export class TaskBoardComponent {
  readonly tasks = inject(TasksService);
  private readonly spatial = inject(SpatialBus);
  private readonly drawer = inject(DrawerService);

  // ── Interactions liste (touch/clavier complètent les boutons existants) ──
  private pressTimer: ReturnType<typeof setTimeout> | null = null;
  private swipe: { id: number; x: number; y: number; dx: number; el: HTMLElement } | null = null;

  private vibrate(ms: number): void {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* non supporté */
    }
  }

  /** Long-press (600ms) = éditer ; swipe horizontal >80px = basculer terminé. */
  onItemPointerDown(event: PointerEvent, task: Task): void {
    if ((event.target as HTMLElement).closest('button, input, a, select, textarea')) return;
    const el = event.currentTarget as HTMLElement;
    this.swipe = { id: task.id, x: event.clientX, y: event.clientY, dx: 0, el };
    this.clearPressTimer();
    this.pressTimer = setTimeout(() => {
      this.vibrate(15);
      this.askEdit(task, event);
    }, 600);
  }

  onItemPointerMove(event: PointerEvent): void {
    if (!this.swipe) return;
    const dx = event.clientX - this.swipe.x;
    const dy = event.clientY - this.swipe.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      this.cancelSwipe();
      return;
    }
    if (Math.abs(dx) > 8) this.clearPressTimer();
    this.swipe.dx = Math.max(-120, Math.min(120, dx));
    this.swipe.el.style.transition = 'none';
    this.swipe.el.style.transform = `translateX(${this.swipe.dx}px)`;
  }

  onItemPointerUp(event: PointerEvent, task: Task): void {
    this.clearPressTimer();
    const sw = this.swipe;
    this.swipe = null;
    if (!sw) return;
    sw.el.style.transition = '';
    sw.el.style.transform = '';
    if (Math.abs(sw.dx) > 80) {
      const next = task.status === 'TERMINE' ? 'A_FAIRE' : 'TERMINE';
      this.vibrate(20);
      this.tasks.update(task.id, { status: next }).subscribe((res) => {
        if (!res) this.tasks.load().subscribe();
      });
    }
  }

  onItemPointerCancel(): void {
    this.cancelSwipe();
  }

  private cancelSwipe(): void {
    this.clearPressTimer();
    if (this.swipe) {
      this.swipe.el.style.transition = '';
      this.swipe.el.style.transform = '';
      this.swipe = null;
    }
  }

  private clearPressTimer(): void {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = null;
    }
  }

  /** Clic droit / appui long navigateur : ouvrir le détail (les boutons restent l'alternative). */
  onItemContextMenu(event: Event, task: Task): void {
    event.preventDefault();
    this.askOpen(task, event);
  }

  /** Raccourcis : N = nouvelle tâche, Échap = vider la sélection (hors champs de saisie). */
  @HostListener('window:keydown', ['$event'])
  onBoardKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if ((event.key === 'n' || event.key === 'N') && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this.createTask();
    } else if (event.key === 'Escape' && this.selected().length) {
      this.clearSelection();
    }
  }

  /** État vide : CTA première tâche (formulaire en drawer, comme le shell). */
  createTask(): void {
    const mobile = window.matchMedia('(max-width: 767.98px)').matches;
    this.drawer.show('task-form', null, mobile ? 'bottom' : 'start');
  }

  readonly openTask = output<Task>();
  readonly editTask = output<Task>();
  readonly removeTask = output<Task>();

  readonly view = signal<TaskView>(storedView());
  readonly selected = signal<number[]>([]);
  readonly bulkStatus = signal<TaskStatus>('EN_COURS');
  readonly ghost = signal<{ title: string; x: number; y: number } | null>(null);
  readonly over = signal<TaskStatus | null>(null);
  readonly live = signal('');
  readonly history = signal<BlockHistory | null>(null);
  readonly minute = signal(1);

  readonly columns: { id: TaskStatus; label: string }[] = [
    { id: 'A_FAIRE', label: 'To do' },
    { id: 'EN_COURS', label: 'In progress' },
    { id: 'TERMINE', label: 'Done' },
  ];

  readonly filters: ('ALL' | TaskStatus)[] = ['ALL', 'A_FAIRE', 'EN_COURS', 'TERMINE'];
  readonly priorityFilters: ('ALL' | TaskPriority)[] = ['ALL', 'BASSE', 'MOYENNE', 'HAUTE'];

  statusLabel(value: string): string {
    if (value === 'ALL') return 'All';
    return this.columns.find((column) => column.id === value)?.label ?? value;
  }

  priorityLabel(value: string): string {
    if (value === 'ALL') return 'Priority';
    if (value === 'BASSE') return 'Low';
    if (value === 'MOYENNE') return 'Medium';
    if (value === 'HAUTE') return 'High';
    return value;
  }

  private drag: { id: number; pointerId: number; x: number; y: number; moved: boolean } | null = null;
  private rail: { pointerId: number; x: number; carry: number } | null = null;
  private seenSpatial = 0;

  constructor() {
    effect(() => {
      const tick = this.spatial.selectTick();
      if (!tick || tick.seq === this.seenSpatial || !tick.node.history) return;
      this.seenSpatial = tick.seq;
      this.history.set(tick.node.history);
      this.minute.set(tick.node.history.minutes.find((item) => item.state === 'in progress')?.n ?? 1);
      this.setView('kanban');
    });
  }

  setView(view: TaskView) {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* ignore */
    }
  }

  setFilter(filter: 'ALL' | TaskStatus) {
    this.tasks.filter.set(filter);
  }

  setPriorityFilter(filter: 'ALL' | TaskPriority) {
    this.tasks.priorityFilter.set(filter);
  }

  columnTasks(status: TaskStatus): Task[] {
    return this.tasks.filtered().filter((task) => task.status === status);
  }

  isSelected(id: number): boolean {
    return this.selected().includes(id);
  }

  toggle(id: number) {
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  }

  clearSelection() {
    this.selected.set([]);
  }

  priorityClass(priority: TaskPriority) {
    if (priority === 'HAUTE') return 'b-haute';
    if (priority === 'MOYENNE') return 'b-moy';
    return 'b-ok';
  }

  onCardPointerDown(event: PointerEvent, task: Task) {
    if (this.view() !== 'kanban') return;
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, label')) return;
    const card = event.currentTarget as HTMLElement;
    try {
      card.setPointerCapture(event.pointerId);
    } catch {
      /* le pointeur synthétique ou déjà relâché ne se capture pas */
    }
    this.drag = { id: task.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  onCardPointerMove(event: PointerEvent, task: Task) {
    if (!this.drag || this.drag.pointerId !== event.pointerId || this.drag.id !== task.id) return;
    const distance = Math.hypot(event.clientX - this.drag.x, event.clientY - this.drag.y);
    if (!this.drag.moved && distance < 6) return;
    this.drag.moved = true;
    this.ghost.set({ title: task.title, x: event.clientX, y: event.clientY });
    this.over.set(this.dropStatus(event.clientX, event.clientY));
  }

  onCardPointerUp(event: PointerEvent, task: Task) {
    if (!this.drag || this.drag.pointerId !== event.pointerId || this.drag.id !== task.id) return;
    const moved = this.drag.moved;
    const dest = this.over();
    this.drag = null;
    this.ghost.set(null);
    this.over.set(null);
    if (moved && dest && dest !== task.status) {
      this.moveStatus(task, dest);
      return;
    }
    if (!moved) this.toggle(task.id);
  }

  private dropStatus(x: number, y: number): TaskStatus | null {
    // Sous les panneaux spatiaux en perspective, elementsFromPoint rate
    // les colonnes (le centre du rect projeté tombe hors du quad peint).
    // Test géométrique sur les rects visuels, plus petite surface gagnante.
    let best: string | null = null;
    let bestArea = Infinity;
    for (const el of Array.from(document.querySelectorAll('[data-drop-status]'))) {
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const area = r.width * r.height;
      if (area < bestArea) {
        bestArea = area;
        best = el.getAttribute('data-drop-status');
      }
    }
    return best === 'A_FAIRE' || best === 'EN_COURS' || best === 'TERMINE' ? best : null;
  }

  onCardPointerCancel() {
    this.drag = null;
    this.ghost.set(null);
    this.over.set(null);
  }

  onCardKey(event: KeyboardEvent, task: Task) {
    const target = event.target as HTMLElement;
    if (target.closest('input, select, textarea')) return;
    const index = STATUSES.indexOf(task.status);
    if (event.key === 'ArrowRight' && index < STATUSES.length - 1) {
      event.preventDefault();
      this.moveStatus(task, STATUSES[index + 1]);
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.moveStatus(task, STATUSES[index - 1]);
    }
  }

  onStatusInput(task: Task, status: string) {
    if (status !== 'A_FAIRE' && status !== 'EN_COURS' && status !== 'TERMINE') return;
    this.moveStatus(task, status);
  }

  setBulk(status: string) {
    if (status === 'A_FAIRE' || status === 'EN_COURS' || status === 'TERMINE') this.bulkStatus.set(status);
  }

  shiftMinute(dir: 1 | -1) {
    const block = this.history();
    if (!block) return;
    const nextMinute = this.minute() + dir;
    if (nextMinute >= 1 && nextMinute <= 6) {
      this.minute.set(nextMinute);
      return;
    }
    const stepped = blockHistory(block.offset + dir, block.step + dir);
    this.history.set(stepped);
    this.minute.set(dir > 0 ? 1 : 6);
  }

  onRailDown(event: PointerEvent) {
    const rail = event.currentTarget as HTMLElement;
    try {
      rail.setPointerCapture(event.pointerId);
    } catch {
      /* pointeur déjà relâché */
    }
    this.rail = { pointerId: event.pointerId, x: event.clientX, carry: 0 };
  }

  onRailMove(event: PointerEvent) {
    if (!this.rail || this.rail.pointerId !== event.pointerId) return;
    this.rail.carry += event.clientX - this.rail.x;
    this.rail.x = event.clientX;
    while (this.rail.carry >= 36) {
      this.rail.carry -= 36;
      this.shiftMinute(1);
    }
    while (this.rail.carry <= -36) {
      this.rail.carry += 36;
      this.shiftMinute(-1);
    }
  }

  onRailUp(event: PointerEvent) {
    if (!this.rail || this.rail.pointerId !== event.pointerId) return;
    this.rail = null;
  }

  moveSelected() {
    const status = this.bulkStatus();
    const chosen = this.tasks.tasks().filter((task) => this.selected().includes(task.id));
    for (const task of chosen) this.moveStatus(task, status);
  }

  moveStatus(task: Task, status: TaskStatus) {
    if (task.status === status) return;
    this.tasks.tasks.update((list) => list.map((item) => (item.id === task.id ? { ...item, status } : item)));
    this.live.set(`${task.title} · ${this.statusLabel(status)}`);
    this.tasks.update(task.id, { status }).subscribe((res) => {
      if (!res) this.tasks.load().subscribe();
    });
  }

  askRemove(task: Task, event: Event) {
    event.stopPropagation();
    this.removeTask.emit(task);
  }

  askEdit(task: Task, event: Event) {
    event.stopPropagation();
    this.editTask.emit(task);
  }

  askOpen(task: Task, event: Event) {
    event.stopPropagation();
    this.openTask.emit(task);
  }
}
