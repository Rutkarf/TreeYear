import { Injectable, signal } from '@angular/core';
import { DrawerId, Task } from '../models/models';

export type DrawerEdge = 'center' | 'top' | 'bottom' | 'start' | 'end';

@Injectable({ providedIn: 'root' })
export class DrawerService {
  readonly open = signal<DrawerId>(null);
  readonly taskContext = signal<Task | null>(null);
  readonly edge = signal<DrawerEdge>('center');

  show(id: Exclude<DrawerId, null>, task: Task | null = null, edge: DrawerEdge = 'center') {
    this.taskContext.set(task);
    this.edge.set(edge);
    this.open.set(id);
  }

  close() {
    this.open.set(null);
    this.taskContext.set(null);
    this.edge.set('center');
  }
}
