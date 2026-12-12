import { Component, ElementRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SpatialBus } from './core/services/spatial-bus.service';
import {
  SpatialNode,
  StairsCanvasComponent,
} from './shared/components/stairs-canvas/stairs-canvas.component';
import { TaskVirtualComponent } from './shared/components/task-virtual/task-virtual.component';

@Component({
  imports: [RouterOutlet, StairsCanvasComponent, TaskVirtualComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly spatial = inject(SpatialBus);
  private readonly host = inject(ElementRef<HTMLElement>);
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
}
