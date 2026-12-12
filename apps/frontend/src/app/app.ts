import { Component, ElementRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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

@Component({
  imports: [RouterOutlet, StairsCanvasComponent, TaskVirtualComponent, AgeCallGate, OrganismSelectDrawer, TodolistPreface],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly spatial = inject(SpatialBus);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly age = inject(AgeGateService);
  readonly ovni = inject(OvniEntryService);
  readonly preface = inject(PrefaceEntryService);
  readonly centerSpace = signal(false);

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

  /** Préface ToDoList → O.V.N.I. : l’une repart dans la profondeur pendant que l’autre arrive. */
  onPrefaceProceed(): void {
    this.preface.close();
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
