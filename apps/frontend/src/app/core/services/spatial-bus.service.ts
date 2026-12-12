import { Injectable, signal } from '@angular/core';
import { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';

export interface SpatialTick {
  node: SpatialNode;
  seq: number;
}

@Injectable({ providedIn: 'root' })
export class SpatialBus {
  private seq = 0;
  readonly selectTick = signal<SpatialTick | null>(null);
  readonly openTick = signal<SpatialTick | null>(null);

  select(node: SpatialNode) {
    this.selectTick.set({ node, seq: ++this.seq });
  }

  open(node: SpatialNode) {
    this.openTick.set({ node, seq: ++this.seq });
  }
}
