import { Injectable, inject, signal, computed } from '@angular/core';
import { tap, catchError, of, finalize } from 'rxjs';
import { AnalyticsService } from './analytics.service';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { ApiOk, Task, TaskPriority, TaskStatus } from '../models/models';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);
  readonly tasks = signal<Task[]>([]);
  readonly filter = signal<'ALL' | TaskStatus>('ALL');
  readonly priorityFilter = signal<'ALL' | TaskPriority>('ALL');
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  readonly filtered = computed(() => {
    const status = this.filter();
    const priority = this.priorityFilter();
    return this.tasks().filter((t) => {
      if (status !== 'ALL' && t.status !== status) return false;
      if (priority !== 'ALL' && t.priority !== priority) return false;
      return true;
    });
  });

  load() {
    // Anonymous boot must not fire /tasks (401 in console + interceptor redirect).
    if (!this.auth.isLoggedIn()) return of(null);
    this.loading.set(true);
    this.error.set(null);
    return this.api.get<ApiOk<{ tasks: Task[] }>>('/tasks').pipe(
      tap((res) => this.tasks.set(res.tasks)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Erreur chargement tâches');
        return of(null);
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  create(payload: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date?: string | null;
    description?: string | null;
  }) {
    this.error.set(null);
    return this.api.post<ApiOk<{ task: Task }>>('/tasks', payload).pipe(
      tap((res) => {
        this.tasks.update((list) => [res.task, ...list]);
        this.analytics.track('task_created');
      }),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Création impossible');
        return of(null);
      }),
    );
  }

  update(id: number, payload: Partial<Task>) {
    this.error.set(null);
    return this.api.patch<ApiOk<{ task: Task }>>(`/tasks/${id}`, payload).pipe(
      tap((res) => {
        this.tasks.update((list) => list.map((t) => (t.id === id ? res.task : t)));
        if (res.task.status === 'TERMINE') this.analytics.track('task_completed');
      }),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Modification impossible');
        return of(null);
      }),
    );
  }

  remove(id: number) {
    this.error.set(null);
    return this.api.delete<ApiOk<{ deleted: number }>>(`/tasks/${id}`).pipe(
      tap(() => this.tasks.update((list) => list.filter((t) => t.id !== id))),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Suppression impossible');
        return of(null);
      }),
    );
  }

  /** Compare due_date (YYYY-MM-DD) to Europe/Paris calendar day (T12). */
  isOverdue(task: Task): boolean {
    if (!task.due_date || task.status === 'TERMINE') return false;
    return task.due_date < this.parisToday();
  }

  private parisToday(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
}
