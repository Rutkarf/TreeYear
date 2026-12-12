import { Component, HostBinding, HostListener, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { DesktopComponent } from '../desktop/desktop.component';
import { MobileComponent } from '../mobile/mobile.component';
import { DrawerService } from '../../core/services/drawer.service';
import { PrefaceEntryService } from '../../preface/preface-entry.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, DesktopComponent, MobileComponent],
  template: `
    <p class="visually-hidden">TreeYear · Resurgence</p>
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
      /* xxl keeps 10vw/10vh. Tablet (lg/xl) keeps the side gutter, drops the tall 10vh. */
      @media (max-width: 1399.98px) {
        :host {
          margin: 0.35rem 10vw 3.85rem;
          height: calc(100dvh - 4.2rem);
        }
      }
      @media (max-width: 767.98px) {
        :host {
          margin: 0;
          width: 100%;
          height: 100dvh;
        }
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
  private readonly preface = inject(PrefaceEntryService);

  /** Accueil spatial : ce shell est le fond global inerte derrière les
      panneaux beside — ni focusable ni exposé aux AT. Hors beside (ou
      masqué en plat), comportement normal. */
  @HostBinding('attr.inert')
  get inertAttr(): string | null {
    return this.preface.beside() ? '' : null;
  }

  @HostBinding('attr.aria-hidden')
  get ariaHiddenAttr(): string | null {
    return this.preface.beside() ? 'true' : null;
  }

  /** Atténuation du fond en Accueil spatial, en style inline (cascade
      déterministe, insensible à l'ordre des feuilles du dev-server) :
      le /dashboard reste présent derrière les panneaux beside sans
      rivaliser avec eux. */
  @HostBinding('style.opacity')
  get bgOpacity(): string | null {
    return this.preface.beside() ? '0.68' : null;
  }

  @HostBinding('style.filter')
  get bgFilter(): string | null {
    return this.preface.beside() ? 'saturate(0.8) brightness(0.82)' : null;
  }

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
    /* Bootstrap md: phone uses the mobile shell. lg/xl tablets stay on the desktop columns. */
    this.isMobile.set(window.matchMedia('(max-width: 767.98px)').matches);
  }

  private syncRouteDrawer() {
    const path = this.router.url.split('?')[0];
    if (path.startsWith('/tasks/new') || path.endsWith('/edit')) {
      this.drawer.show('task-form', null, this.isMobile() ? 'bottom' : 'start');
    } else if (/^\/tasks\/\d+$/.test(path)) {
      this.drawer.show('task-detail', null, this.isMobile() ? 'bottom' : 'start');
    } else if (path === '/treeyear' || path === '/treeyear/') {
      this.drawer.show('slot', null, this.isMobile() ? 'bottom' : 'end');
    } else if (path.startsWith('/treeyear/skuad')) {
      this.drawer.show('skuad', null, this.isMobile() ? 'start' : 'end');
    } else if (path.startsWith('/treeyear/arena')) {
      this.drawer.show('challenge', null, 'end');
    }
  }
}
