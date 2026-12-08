import { Injectable, inject, signal, computed } from '@angular/core';
import { tap, catchError, of } from 'rxjs';
import { ApiService } from './api.service';
import { ApiOk, Task, TaskPriority, TaskStatus } from '../models/models';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly api = inject(ApiService);
  readonly tasks = signal<Task[]>([]);
  readonly filter = signal<'ALL' | TaskStatus>('ALL');
  readonly error = signal<string | null>(null);

  readonly filtered = computed(() => {
    const f = this.filter();
    const all = this.tasks();
    return f === 'ALL' ? all : all.filter((t) => t.status === f);
  });

  load() {
    return this.api.get<ApiOk<{ tasks: Task[] }>>('/tasks').pipe(
      tap((res) => this.tasks.set(res.tasks)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Erreur chargement tâches');
        return of(null);
      }),
    );
  }

  create(payload: { title: string; status: TaskStatus; priority: TaskPriority; due_date?: string | null; description?: string | null }) {
    return this.api.post<ApiOk<{ task: Task }>>('/tasks', payload).pipe(
      tap((res) => this.tasks.update((list) => [res.task, ...list])),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Création impossible');
        return of(null);
      }),
    );
  }

  update(id: number, payload: Partial<Task>) {
    return this.api.patch<ApiOk<{ task: Task }>>(`/tasks/${id}`, payload).pipe(
      tap((res) => this.tasks.update((list) => list.map((t) => (t.id === id ? res.task : t)))),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Modification impossible');
        return of(null);
      }),
    );
  }

  remove(id: number) {
    return this.api.delete<ApiOk<{ deleted: number }>>(`/tasks/${id}`).pipe(
      tap(() => this.tasks.update((list) => list.filter((t) => t.id !== id))),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Suppression impossible');
        return of(null);
      }),
    );
  }

  isOverdue(task: Task): boolean {
    if (!task.due_date || task.status === 'TERMINE') return false;
    return task.due_date < new Date().toISOString().slice(0, 10);
  }
}
