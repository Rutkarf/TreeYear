import { Component, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { DrawerService } from '../../../core/services/drawer.service';
import { TasksService } from '../../../core/services/tasks.service';
import { DragTiltDirective } from '../../../core/directives/drag-tilt.directive';
import { TreeYearService } from '../../../core/services/treeyear.service';
import { Task, TaskPriority, TaskStatus } from '../../../core/models/models';

@Component({
  selector: 'app-task-virtual',
  standalone: true,
  imports: [CommonModule, FormsModule, DragTiltDirective],
  templateUrl: './task-virtual.component.html',
  styleUrl: './task-virtual.component.css',
})
export class TaskVirtualComponent {
  readonly auth = inject(AuthService);
  readonly tasks = inject(TasksService);
  readonly ty = inject(TreeYearService);
  private readonly drawer = inject(DrawerService);

  readonly leaveScene = output<void>();
  readonly open = signal(false);
  readonly editing = signal<number | null>(null);
  readonly detail = signal<number | null>(null);

  title = '';
  status: TaskStatus = 'A_FAIRE';
  priority: TaskPriority = 'MOYENNE';
  due_date = '';

  editTitle = '';
  editStatus: TaskStatus = 'A_FAIRE';
  editPriority: TaskPriority = 'MOYENNE';
  editDue = '';

  readonly filters: ('ALL' | TaskStatus)[] = ['ALL', 'A_FAIRE', 'EN_COURS', 'TERMINE'];

  toggle() {
    const next = !this.open();
    this.open.set(next);
    if (next && this.auth.isLoggedIn()) {
      if (this.tasks.tasks().length === 0) this.tasks.load().subscribe();
      if (!this.ty.currentSlot()) this.ty.loadCurrent().subscribe();
    }
  }

  setFilter(filter: 'ALL' | TaskStatus) {
    this.tasks.filter.set(filter);
  }

  askAuth() {
    this.leaveScene.emit();
    this.drawer.show('auth');
  }

  createTask() {
    if (!this.auth.isLoggedIn()) {
      this.askAuth();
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

  priorityClass(priority: TaskPriority) {
    if (priority === 'HAUTE') return 'b-haute';
    if (priority === 'MOYENNE') return 'b-moy';
    return 'b-ok';
  }

  toggleDetail(task: Task) {
    this.detail.update((id) => (id === task.id ? null : task.id));
  }

  startEdit(task: Task) {
    this.editing.set(task.id);
    this.editTitle = task.title;
    this.editStatus = task.status;
    this.editPriority = task.priority;
    this.editDue = task.due_date || '';
  }

  saveEdit(task: Task) {
    const title = this.editTitle.trim();
    if (!title) return;
    this.tasks
      .update(task.id, {
        title,
        status: this.editStatus,
        priority: this.editPriority,
        due_date: this.editDue || null,
      })
      .subscribe((res) => {
        if (res) this.editing.set(null);
      });
  }

  deleteTask(task: Task) {
    if (!confirm(`Supprimer « ${task.title} » ?`)) return;
    this.tasks.remove(task.id).subscribe();
  }
}
