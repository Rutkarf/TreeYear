import { Component, HostListener, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DesktopComponent } from '../desktop/desktop.component';
import { MobileComponent } from '../mobile/mobile.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, DesktopComponent, MobileComponent],
  template: `
    @if (isMobile()) {
      <app-mobile />
    } @else {
      <app-desktop />
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        height: 100%;
      }
    `,
  ],
})
export class ShellComponent implements OnInit {
  readonly isMobile = signal(false);

  ngOnInit() {
    this.update();
  }

  @HostListener('window:resize')
  onResize() {
    this.update();
  }

  private update() {
    this.isMobile.set(window.matchMedia('(max-width: 767.98px)').matches);
  }
}
