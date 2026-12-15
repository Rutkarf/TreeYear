import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { DrawerService } from '../core/services/drawer.service';
import { TasksService } from '../core/services/tasks.service';
import { TreeYearService } from '../core/services/treeyear.service';
import { DragTiltDirective } from '../core/directives/drag-tilt.directive';
import type { StagePhase } from '../core/services/stage-entry';
import { Task, TaskPriority, TaskStatus } from '../core/models/models';
import { TaskBoardComponent } from '../shared/components/task-board/task-board.component';
import { DynamicBarComponent } from '../shared/components/dynamic-bar/dynamic-bar.component';
import { DynamicBarToggleComponent } from '../shared/components/dynamic-bar/dynamic-bar-toggle.component';
import { R4v3TokenFxService } from '../core/services/r4v3-token-fx.service';
const STATUSES: TaskStatus[] = ['A_FAIRE', 'EN_COURS', 'TERMINE'];

/**
 * Préface « ToDoList » — première destination
 * après la séquence d’appel centrale, avant le choix O.V.N.I. Plus de
 * sign-in interne ici : l'accès passe par le drawer auth / la navbar.
 * Les deux
 * accès laboratoire vivent dans le composant O.V.N.I.
 * (organism-select-drawer), pas dans ce hero.
 * Bas du panneau : tableau Kanban type GitHub Project (maquette
 * `docs/TreeYear_Client_Board_GitHubAD.png`), colonnes = domaine Merise
 * TASK.COD_STATUS (MCD → table `tasks` MLD/MPD), CRUD via TasksService.
 */
@Component({
  selector: 'app-todolist-preface',
  imports: [
    CommonModule,
    FormsModule,
    DragTiltDirective,
    TaskBoardComponent,
    DynamicBarComponent,
    DynamicBarToggleComponent,
  ],
  templateUrl: './todolist-preface.html',
  styleUrl: './todolist-preface.css',
})
export class TodolistPreface {
  readonly show = input(false);
  readonly phase = input<StagePhase>('settled');
  readonly cover = input(false);
  /** Plan à droite du jeton, dans la scène d’appel — pas une modale. */
  readonly beside = input(false);
  /** Relayé après session ouverte : déverrouille le choix O.V.N.I. */
  readonly proceed = output<void>();

  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  /** Relais d'animation : les actions de la préface célèbrent PillzBot / la scène OVNI. */
  private readonly tokenFx = inject(R4v3TokenFxService);
  /** Fusion « CRUD perso » : même tiroir auth que le panneau PillzBit d'origine. */
  private readonly drawer = inject(DrawerService);

  // ── Tableau Kanban TASK (bas du panneau, GitHub Project) ──
  readonly columns: { id: TaskStatus; label: string }[] = [
    { id: 'A_FAIRE', label: 'To do' },
    { id: 'EN_COURS', label: 'In progress' },
    { id: 'TERMINE', label: 'Done' },
  ];
  readonly statusFilters: ('ALL' | TaskStatus)[] = ['ALL', 'A_FAIRE', 'EN_COURS', 'TERMINE'];
  readonly priorityFilters: ('ALL' | TaskPriority)[] = ['ALL', 'BASSE', 'MOYENNE', 'HAUTE'];
  readonly showForm = signal(false);
  /** Barre dynamique du tableau : repliée, elle affiche compteurs de colonnes + slot courant. */
  readonly boardCollapsed = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<number | null>(null);
  readonly dragOver = signal<TaskStatus | null>(null);
  readonly formError = signal<string | null>(null);
  private dragId: number | null = null;
  private lastDragEndAt = 0;

  // Champs formulaire — codes MLD table `tasks` (LIB_TITLE, COD_STATUS, …)
  tTitle = '';
  tStatus: TaskStatus = 'A_FAIRE';
  tPriority: TaskPriority = 'MOYENNE';
  tDue = '';
  tDesc = '';

  constructor() {
    this.auth.refresh().subscribe();
    // Session ouverte → alimente le tableau du bas (RG02 : anonyme = aucun appel).
    effect(() => {
      if (this.auth.isLoggedIn()) {
        this.tasks.load().subscribe();
        this.ty.loadCurrent().subscribe();
        this.ty.loadSlots().subscribe();
      }
    });
  }

  logout(): void {
    this.auth.logout().subscribe(() => {
      this.tasks.tasks.set([]);
      this.cancelForm();
      this.pendingDelete.set(null);
    });
  }

  // ── Kanban : lecture / filtres (signaux TasksService partagés) ──

  columnTasks(status: TaskStatus): Task[] {
    return this.tasks.filtered().filter((t) => t.status === status);
  }

  setStatusFilter(f: 'ALL' | TaskStatus): void {
    this.tasks.filter.set(f);
  }

  setPriorityFilter(p: 'ALL' | TaskPriority): void {
    this.tasks.priorityFilter.set(p);
  }

  priorityClass(p: TaskPriority): string {
    if (p === 'HAUTE') return 'ty-board__prio--haute';
    if (p === 'MOYENNE') return 'ty-board__prio--moyenne';
    return 'ty-board__prio--basse';
  }

  moveStatus(task: Task, status: TaskStatus): void {
    if (task.status === status) return;
    this.tokenFx.celebrate('step', {
      origin: 'preface',
      accent: 0xd9b340,
      dir: STATUSES.indexOf(status) > STATUSES.indexOf(task.status) ? 1 : -1,
    });
    // Optimiste comme le task-board du dashboard, rechargement si refus serveur (T10).
    this.tasks.tasks.update((list) => list.map((t) => (t.id === task.id ? { ...t, status } : t)));
    this.tasks.update(task.id, { status }).subscribe((res) => {
      if (!res) this.tasks.load().subscribe();
    });
  }

  // ── Carte surélevée : menu de personnalisation du Sprint (5 minutes) ──
  // Clic, Entrée/Espace ou double-clic sur un carreau : la carte monte en
  // hauteur (classe is-elevated) et déplie son menu Sprint — les champs de
  // la tâche (titre/statut/priorité/échéance/description) éditables sur
  // place, avec le slot courant (SLOT_BLOCK = le sprint de 5 minutes) en
  // contexte. Aucun scroll ni vol de focus vers un formulaire haut : la
  // carte reste en place, le double-clic reste donc fiable.
  readonly expandedCard = signal<number | null>(null);
  private lastCardClickId = 0;
  private lastCardClickAt = 0;
  readonly sprintError = signal<string | null>(null);
  sTitle = '';
  sStatus: TaskStatus = 'A_FAIRE';
  sPriority: TaskPriority = 'MOYENNE';
  sDue = '';
  sDesc = '';

  toggleCardSprint(task: Task): void {
    if (this.expandedCard() === task.id) {
      this.cancelCardSprint();
      return;
    }
    this.sTitle = task.title;
    this.sStatus = task.status;
    this.sPriority = task.priority;
    this.sDue = task.due_date || '';
    this.sDesc = task.description || '';
    this.sprintError.set(null);
    this.expandedCard.set(task.id);
    // Focus dans le menu Sprint : lecture/édition immédiate au clavier.
    setTimeout(() => {
      document.getElementById(`sprint-title-${task.id}`)?.focus();
    }, 0);
  }

  cancelCardSprint(): void {
    this.expandedCard.set(null);
    this.sprintError.set(null);
  }

  saveCardSprint(task: Task): void {
    if (!this.sTitle.trim()) {
      this.sprintError.set('LIB_TITLE obligatoire · RG07');
      return;
    }
    this.tasks
      .update(task.id, {
        title: this.sTitle.trim(),
        status: this.sStatus,
        priority: this.sPriority,
        due_date: this.sDue || null,
        description: this.sDesc || null,
      })
      .subscribe((res) => {
        if (res) {
          this.tokenFx.celebrate('pick', { origin: 'preface', accent: 0xd9b340 });
          this.cancelCardSprint();
        } else {
          this.sprintError.set(this.tasks.error());
        }
      });
  }

  /** ←/→ sur carte focalisée : change de colonne (accessibilité du drag).
   *  Entrée/Espace : surélève la carte (menu Sprint) ; Échap : la rabaisse. */
  onCardKey(event: KeyboardEvent, task: Task): void {
    const target = event.target as HTMLElement;
    if (target.closest('input, select, textarea, button')) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.toggleCardSprint(task);
      return;
    }
    if (event.key === 'Escape' && this.expandedCard() === task.id) {
      event.preventDefault();
      this.cancelCardSprint();
      return;
    }
    const i = STATUSES.indexOf(task.status);
    if (event.key === 'ArrowRight' && i < STATUSES.length - 1) {
      event.preventDefault();
      this.moveStatus(task, STATUSES[i + 1]);
    } else if (event.key === 'ArrowLeft' && i > 0) {
      event.preventDefault();
      this.moveStatus(task, STATUSES[i - 1]);
    }
  }

  // Drag & drop GitHub Project (souris) — boutons ←/→ et clavier couvrent le tactile.
  onDragStart(event: DragEvent, task: Task): void {
    this.dragId = task.id;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(task.id));
    }
  }

  onDragEnd(): void {
    this.dragId = null;
    this.dragOver.set(null);
    this.lastDragEndAt = Date.now();
  }

  /** Clic sur la carte (hors boutons) = modifier : le CRUD clic complète le drag & drop. */
  onCardClick(event: MouseEvent, task: Task): void {
    if (Date.now() - this.lastDragEndAt < 300) return;
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    if (this.pendingDelete() === task.id) return;
    // Détection manuelle du double-clic : entre les deux clics, la carte
    // surélevée change de géométrie (le second clic ne vise plus le même
    // élément, le navigateur ne produit alors aucun événement dblclick).
    const now = Date.now();
    const isDouble = this.lastCardClickId === task.id && now - this.lastCardClickAt < 650;
    this.lastCardClickId = task.id;
    this.lastCardClickAt = now;
    if (isDouble) {
      if (this.expandedCard() !== task.id) this.toggleCardSprint(task);
      return;
    }
    this.toggleCardSprint(task);
  }

  /** Double-clic sur la carte : la surélève et ouvre son menu Sprint.
   *  Ouverture seule (pas de toggle) : les deux clics ont déjà basculé
   *  l'élévation via onCardClick, le dblclick la rouvre de façon stable. */
  onCardDblClick(event: MouseEvent, task: Task): void {
    if ((event.target as HTMLElement).closest('button, a')) return;
    if (this.pendingDelete() === task.id) return;
    if (this.expandedCard() !== task.id) this.toggleCardSprint(task);
  }

  onColumnDragOver(event: DragEvent, status: TaskStatus): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.dragOver.set(status);
  }

  onColumnDrop(event: DragEvent, status: TaskStatus): void {
    event.preventDefault();
    const id = this.dragId ?? Number(event.dataTransfer?.getData('text/plain'));
    this.onDragEnd();
    if (!id) return;
    const task = this.tasks.tasks().find((t) => t.id === id);
    if (task) this.moveStatus(task, status);
  }

  // ── Formulaire inline CREATE / UPDATE TASK ──

  startCreate(preset?: TaskStatus): void {
    this.editingId.set(null);
    this.tTitle = '';
    this.tStatus = preset ?? 'A_FAIRE';
    this.tPriority = 'MOYENNE';
    this.tDue = '';
    this.tDesc = '';
    this.formError.set(null);
    this.showForm.set(true);
  }

  startEdit(task: Task): void {
    this.editingId.set(task.id);
    this.tTitle = task.title;
    this.tStatus = task.status;
    this.tPriority = task.priority;
    this.tDue = task.due_date || '';
    this.tDesc = task.description || '';
    this.formError.set(null);
    this.showForm.set(true);
  }

  cancelForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.formError.set(null);
  }

  saveTask(): void {
    if (!this.tTitle.trim()) {
      this.formError.set('LIB_TITLE obligatoire · RG07');
      return;
    }
    const payload = {
      title: this.tTitle.trim(),
      status: this.tStatus,
      priority: this.tPriority,
      due_date: this.tDue || null,
      description: this.tDesc || null,
    };
    const editing = this.editingId();
    const obs = editing ? this.tasks.update(editing, payload) : this.tasks.create(payload);
    obs.subscribe((res) => {
      if (res) {
        this.tokenFx.celebrate('pick', { origin: 'preface', accent: 0xd9b340 });
        this.cancelForm();
      } else this.formError.set(this.tasks.error());
    });
  }

  askDelete(task: Task): void {
    this.pendingDelete.set(task.id);
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
  }

  /** Sortie du task-board existant (vue repliée ci-dessous) : même confirmation que le drawer d'origine. */
  removeFromBoard(task: Task): void {
    if (!confirm(`Supprimer « ${task.title} » ?`)) return;
    this.tasks.remove(task.id).subscribe();
  }

  confirmDelete(): void {
    const id = this.pendingDelete();
    if (!id) return;
    this.tasks.remove(id).subscribe((res) => {
      this.pendingDelete.set(null);
      if (res) this.tokenFx.celebrate('clear', { origin: 'preface', accent: 0xd9b340, dir: -1 });
      if (res && this.editingId() === id) this.cancelForm();
    });
  }

  // ── « Tasks · CRUD perso » (ex-panneau PillzBit app-task-virtual, supprimé :
  // tout son contenu est intégré ici dans ToDoList) ──
  // Reprend telle quelle la logique du panneau PillzBit d'origine (poignée
  // repliable, création rapide toujours visible, édition inline dans la
  // ligne, détail repliable, suppression par confirm()), avec ses propres
  // signaux/champs préfixés « perso » pour ne pas collisionner avec le
  // formulaire du tableau (tTitle… editingId).
  readonly persoOpen = signal(false);
  readonly persoDetail = signal<number | null>(null);
  readonly persoEditing = signal<number | null>(null);

  // Création rapide perso — reset titre/échéance après succès, comme l'original.
  persoTitle = '';
  persoStatus: TaskStatus = 'A_FAIRE';
  persoPriority: TaskPriority = 'MOYENNE';
  persoDue = '';

  // Édition inline perso (formulaire dans la ligne, pas le formulaire du haut).
  persoEditTitle = '';
  persoEditStatus: TaskStatus = 'A_FAIRE';
  persoEditPriority: TaskPriority = 'MOYENNE';
  persoEditDue = '';

  /** Poignée PillzBit d'origine : ouvrir recharge tâches + slot courant si besoin. */
  togglePerso(): void {
    const next = !this.persoOpen();
    this.persoOpen.set(next);
    if (next && this.auth.isLoggedIn()) {
      if (this.tasks.tasks().length === 0) this.tasks.load().subscribe();
      if (!this.ty.currentSlot()) this.ty.loadCurrent().subscribe();
    }
  }

  /** Équivalent preface de askAuth() PillzBit : le tiroir auth (pas de scène à quitter ici). */
  askAuthPerso(): void {
    this.drawer.show('auth');
  }

  createPersoTask(): void {
    if (!this.auth.isLoggedIn()) {
      this.askAuthPerso();
      return;
    }
    if (!this.persoTitle.trim()) return;
    this.tasks
      .create({
        title: this.persoTitle.trim(),
        status: this.persoStatus,
        priority: this.persoPriority,
        due_date: this.persoDue || null,
      })
      .subscribe((res) => {
        if (res) {
          this.persoTitle = '';
          this.persoDue = '';
        }
      });
  }

  togglePersoDetail(task: Task): void {
    this.persoDetail.update((id) => (id === task.id ? null : task.id));
  }

  startPersoEdit(task: Task): void {
    this.persoEditing.set(task.id);
    this.persoEditTitle = task.title;
    this.persoEditStatus = task.status;
    this.persoEditPriority = task.priority;
    this.persoEditDue = task.due_date || '';
  }

  savePersoEdit(task: Task): void {
    const title = this.persoEditTitle.trim();
    if (!title) return;
    this.tasks
      .update(task.id, {
        title,
        status: this.persoEditStatus,
        priority: this.persoEditPriority,
        due_date: this.persoEditDue || null,
      })
      .subscribe((res) => {
        if (res) this.persoEditing.set(null);
      });
  }

  cancelPersoEdit(): void {
    this.persoEditing.set(null);
  }

  deletePersoTask(task: Task): void {
    if (!confirm(`Supprimer « ${task.title} » ?`)) return;
    this.tasks.remove(task.id).subscribe((res) => {
      if (res && this.persoEditing() === task.id) this.persoEditing.set(null);
      if (res && this.persoDetail() === task.id) this.persoDetail.set(null);
    });
  }

  // ── SLOT_BLOCK courant (5mn → claim M4T3R, même séquence que le drawer) ──

  applyNow(): void {
    const s = this.ty.currentSlot();
    if (!s) return;
    this.ty.apply(s.id).subscribe((res) => {
      if (res) this.ty.start(s.id).subscribe();
    });
  }

  completeNow(): void {
    const s = this.ty.currentSlot();
    if (s) this.ty.complete(s.id).subscribe();
  }

  claimNow(): void {
    const s = this.ty.claimableSlot();
    if (!s) return;
    this.ty.claim(s.id).subscribe((res) => {
      if (res && typeof res.balance === 'number') {
        this.auth.setBalance(res.balance);
        this.tokenFx.celebrate('validate', { origin: 'preface', accent: 0xd9b340, big: true });
      }
    });
  }

  reloadSlots(): void {
    this.ty.loadCurrent().subscribe();
    this.ty.loadSlots().subscribe();
  }

}
