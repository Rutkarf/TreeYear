import { Injectable, signal } from '@angular/core';
import { DrawerId, Task } from '../models/models';

export type DrawerEdge = 'center' | 'top' | 'bottom' | 'start' | 'end';

const HISTORY_KEY = 'ty-drawer';

@Injectable({ providedIn: 'root' })
export class DrawerService {
  readonly open = signal<DrawerId>(null);
  readonly taskContext = signal<Task | null>(null);
  readonly edge = signal<DrawerEdge>('center');

  private historyBound = false;
  private pushDepth = 0;

  constructor() {
    if (typeof window === 'undefined') return;
    // Android system back / iOS swipe-back via history
    this.historyBound = true;
    window.addEventListener('popstate', this.onPopState);
  }

  show(id: Exclude<DrawerId, null>, task: Task | null = null, edge: DrawerEdge = 'center') {
    this.taskContext.set(task);
    this.edge.set(edge);
    const wasOpen = !!this.open();
    this.open.set(id);
    if (!wasOpen) this.pushHistory();
  }

  close() {
    const wasOpen = !!this.open();
    this.open.set(null);
    this.taskContext.set(null);
    this.edge.set('center');
    if (wasOpen) this.consumeHistory();
  }

  private pushHistory(): void {
    if (typeof history === 'undefined') return;
    try {
      history.pushState({ [HISTORY_KEY]: true, depth: ++this.pushDepth }, '');
    } catch {
      /* ignore */
    }
  }

  private consumeHistory(): void {
    if (typeof history === 'undefined') return;
    try {
      const st = history.state as { [HISTORY_KEY]?: boolean } | null;
      if (st?.[HISTORY_KEY] && this.pushDepth > 0) {
        this.pushDepth = 0;
        history.back();
      }
    } catch {
      /* ignore */
    }
  }

  private readonly onPopState = (): void => {
    if (!this.open()) return;
    this.open.set(null);
    this.taskContext.set(null);
    this.edge.set('center');
    this.pushDepth = 0;
  };
}
