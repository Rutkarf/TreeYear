import { Injectable, signal } from '@angular/core';
import { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';

export interface SpatialTick {
  node: SpatialNode;
  seq: number;
}

export interface SpatialDialogueTick {
  /** Lignes « $ dialogue » de PillzBot (bulle verbale), déjà préfixées `$ `. */
  lines: string[];
  seq: number;
}

@Injectable({ providedIn: 'root' })
export class SpatialBus {
  private seq = 0;
  readonly selectTick = signal<SpatialTick | null>(null);
  readonly openTick = signal<SpatialTick | null>(null);
  readonly dialogueTick = signal<SpatialDialogueTick | null>(null);

  select(node: SpatialNode) {
    this.selectTick.set({ node, seq: ++this.seq });
  }

  open(node: SpatialNode) {
    this.openTick.set({ node, seq: ++this.seq });
  }

  /** Bulle verbale de PillzBot → chat shell Ubuntu (`$ dialogue`). */
  say(lines: string[]) {
    if (!lines.length) return;
    this.dialogueTick.set({ lines: [...lines], seq: ++this.seq });
  }
}
