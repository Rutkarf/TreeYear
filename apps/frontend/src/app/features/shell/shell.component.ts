import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { DesktopComponent } from '../desktop/desktop.component';
import { MobileComponent } from '../mobile/mobile.component';
import { DrawerService } from '../../core/services/drawer.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, DesktopComponent, MobileComponent],
  template: `
    <h1 class="visually-hidden">TreeYear · Resurgence</h1>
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
        flex: 0 0 auto;
        min-height: 0;
        min-width: 0;
        width: calc(100vw - 20vw);
        height: calc(100dvh - 20vh);
        margin: 10vh 10vw;
        overflow: hidden;
        transition:
          margin 1.15s cubic-bezier(0.22, 1, 0.36, 1),
          width 1.15s cubic-bezier(0.22, 1, 0.36, 1),
          height 1.15s cubic-bezier(0.22, 1, 0.36, 1);
      }
      /* Spatial: transparent stage — each app-bg-shell pins on Baltic fond */
      :host-context(app-root.ty-center-space) {
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        background: transparent;
        overflow: visible !important;
        pointer-events: none;
        display: block !important;
        transition: none !important;
      }
    `,
  ],
})
export class ShellComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly drawer = inject(DrawerService);
  readonly isMobile = signal(false);

  ngOnInit() {
    this.update();
    this.syncRouteDrawer();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.syncRouteDrawer());
  }

  @HostListener('window:resize')
  onResize() {
    this.update();
  }

  private update() {
    this.isMobile.set(window.matchMedia('(max-width: 767.98px)').matches);
  }

  private syncRouteDrawer() {
    const path = this.router.url.split('?')[0];
    if (path.startsWith('/taches/ajouter') || path.includes('/modifier')) {
      this.drawer.show('task-form', null, this.isMobile() ? 'bottom' : 'start');
    } else if (/^\/taches\/\d+/.test(path)) {
      this.drawer.show('task-detail', null, this.isMobile() ? 'bottom' : 'start');
    } else if (path.startsWith('/treeyear/skuad')) {
      this.drawer.show('skuad', null, this.isMobile() ? 'start' : 'end');
    } else if (path.startsWith('/treeyear/arene')) {
      this.drawer.show('challenge', null, 'end');
    }
  }
}
