import { Injectable, signal } from '@angular/core';
import type { SpatialNode } from '../../shared/components/stairs-canvas/stairs-canvas.component';

export interface SpatialTick {
  node: SpatialNode;
  seq: number;
}

export interface SpatialDialogueTick {
  /** Lignes « $ dialogue » de PillzBot (bulle verbale), déjà préfixées `$ `. */
  lines: string[];
  seq: number;
}

export interface SpatialGotoTick {
  slot: number;
  seq: number;
}

export interface SpatialInspectTick {
  entity: string;
  seq: number;
}

/**
 * Bus spatial + lignes du Shell Merise **uniques** (desktop et drawer
 * partagent le même historique : plus de divergence entre les deux Shells).
 */
@Injectable({ providedIn: 'root' })
export class SpatialBus {
  private seq = 0;
  readonly selectTick = signal<SpatialTick | null>(null);
  readonly openTick = signal<SpatialTick | null>(null);
  readonly dialogueTick = signal<SpatialDialogueTick | null>(null);
  /** Slot exact sous l'O.V.N.I. (case OR), null hors carte / pas encore posé. */
  readonly ovniSlot = signal<number | null>(null);
  /** Demande de déplacement de l'O.V.N.I. vers un slot (Jarvis). */
  readonly gotoTick = signal<SpatialGotoTick | null>(null);
  /** Demande d'inspection d'une entité dans le Shell (Jarvis). */
  readonly inspectTick = signal<SpatialInspectTick | null>(null);
  /** Demande de Reset Spatial (Jarvis → App.openHomeBeside). */
  readonly resetTick = signal<{ seq: number } | null>(null);
  /** Historique unique du Shell (desktop + drawer), borné à 500 lignes
   * (relevé de 60 pour les sorties du vrai shell Linux, ex. `ls` long). */
  readonly shellLines = signal<string[]>([
    '# Merise shell · TreeYear live',
    '# écrivez à Jarvis librement (une phrase lui suffit) ou tapez une commande Linux (ls, pwd…) — inspect inchangé',
    '$ inspect SLOT_BLOCK',
    'COD_SLOT · BAND RESURGENCES · reward 1 M4T3R',
    'PillzBit> Un seul bloc. Cinq minutes. Je suis avec toi.',
  ]);

  select(node: SpatialNode) {
    this.selectTick.set({ node, seq: ++this.seq });
  }

  open(node: SpatialNode) {
    this.openTick.set({ node, seq: ++this.seq });
  }

  /** Ajoute des lignes au Shell unique (sans tick dialogue). */
  pushShellLines(lines: string[]) {
    if (!lines.length) return;
    this.shellLines.update((current) => [...current, ...lines].slice(-500));
  }

  /** Efface l'écran du Shell (commande `clear` / `shell-reset` du shell Linux). */
  clearShellLines() {
    this.shellLines.set([]);
  }

  /** Bulle verbale de PillzBot / parole Jarvis → Shell unique (`$ dialogue` / `Jarvis> …`). */
  say(lines: string[]) {
    if (!lines.length) return;
    this.pushShellLines(lines);
    this.dialogueTick.set({ lines: [...lines], seq: ++this.seq });
  }

  gotoSlot(slot: number) {
    this.gotoTick.set({ slot, seq: ++this.seq });
  }

  requestInspect(entity: string) {
    this.inspectTick.set({ entity, seq: ++this.seq });
  }

  requestReset() {
    this.resetTick.set({ seq: ++this.seq });
  }
}
