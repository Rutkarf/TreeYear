import { Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { SpatialBus } from './core/services/spatial-bus.service';
import {
  SpatialNode,
  StairsCanvasComponent,
} from './shared/components/stairs-canvas/stairs-canvas.component';
import { TaskVirtualComponent } from './shared/components/task-virtual/task-virtual.component';
import { AgeCallGate } from './shared/age-call-gate/age-call-gate';
import { AgeGateService } from './shared/age-call-gate/age-gate.service';
import { OrganismSelectDrawer } from './organism-select/organism-select-drawer';
import { OvniEntryService } from './organism-select/ovni-entry.service';
import { TodolistPreface } from './preface/todolist-preface';
import { PrefaceEntryService } from './preface/preface-entry.service';
import { ParticleBackgroundComponent } from './star-conquest/particle-background';

@Component({
  imports: [RouterOutlet, StairsCanvasComponent, TaskVirtualComponent, AgeCallGate, OrganismSelectDrawer, TodolistPreface, ParticleBackgroundComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly spatial = inject(SpatialBus);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly age = inject(AgeGateService);
  private readonly auth = inject(AuthService);
  readonly ovni = inject(OvniEntryService);
  readonly preface = inject(PrefaceEntryService);
  readonly centerSpace = signal(false);
  /** Fond galactique ENG autour du jeton : scène d'appel + panneaux beside,
      détruit dès l'entrée au laboratoire (pas de cumul avec la scène stairs). */
  readonly particleBackgroundVisible = computed(() => this.age.active() || this.preface.beside());
  /** Continue déverrouille le carrousel même sans session. */
  private readonly ovniReleased = signal(false);

  constructor() {
    if (this.age.active()) this.preface.showBeside();
    effect(() => {
      const callUp = this.age.active();
      const beside = this.preface.beside();
      if (!callUp && !beside) return;
      // L’appel reste le premier plan. Le carrousel ne monte qu’une fois la séquence terminée.
      if (callUp) {
        this.ovni.showSmoked();
        return;
      }
      if (this.auth.isLoggedIn() || this.ovniReleased()) this.ovni.unlock();
      else this.ovni.showSmoked();
    });
  }

  onSpatialSelect(node: SpatialNode) {
    this.spatial.select(node);
  }

  onSpatialOpen(node: SpatialNode) {
    this.spatial.open(node);
  }

  toggleSpace() {
    const next = !this.centerSpace();
    this.centerSpace.set(next);
    this.host.nativeElement.classList.toggle('ty-center-space', next);
  }

  closeCenter() {
    this.centerSpace.set(false);
    this.host.nativeElement.classList.remove('ty-center-space');
  }

  /** Session ouverte ou Continue : le carrousel O.V.N.I. devient sélectionnable. */
  onPrefaceProceed(): void {
    this.ovniReleased.set(true);
    if (this.age.active()) {
      this.ovni.showSmoked();
      return;
    }
    if (this.preface.beside()) {
      this.ovni.unlock();
      return;
    }
    this.preface.parkAsCover();
    this.ovni.unlock();
    this.ovni.reveal();
    this.ovni.arrive();
  }

  onChimeraChosen(_id: string): void {
    this.ovni.close();
    this.age.end();
  }

  onChimeraClosed(): void {
    this.ovni.close();
    this.age.end();
  }
}
