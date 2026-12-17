import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { DesktopComponent } from '../desktop/desktop.component';
import { DrawerService } from '../../core/services/drawer.service';

/*
  Affichage UNIQUE = desktop, à toutes les tailles :
  tablette = écran desktop, mobile = copie du desktop (même structure
  fluide — navbar nord + shell sw dans le même ordre, aucun layout
  mobile dédié). L'ancien composant Mobile n'est plus rendu (route
  /mobile redirigée vers /dashboard) ; les panneaux beside et le
  couloir spatial sont déjà communs à toutes les largeurs.
*/
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, DesktopComponent],
  /* Classe dédiée du palier tablette/mobile de styles.css : anneau
     levé à 10012 !important sous 768px (mobile, au-dessus d'O.V.N.I. 10010,
     sous la préface 30000) ; le lever interactif inline passe en
     setProperty 'important' (31000) pour rester prioritaire. */
  host: { class: 'ty-shell-ring' },
  template: `
    <p class="visually-hidden">TreeYear · Resurgence</p>
    <app-desktop />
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
      /* Aucun palier tablette/mobile : même cadre desktop fluide partout
         (en mode spatial ci-dessous, le stage prend de toute façon 100%). */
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
  /* Anneau TOUJOURS interactif, y compris en beside (panneaux O.V.N.I. /
     ToDoList au premier plan) : ni inert, ni aria-hidden, ni atténuation
     opacity/filter — Tasks, Chat et Championship/CentralArena restent
     accessibles et lisibles dès l'accueil. La hiérarchie visuelle se joue
     sur l'empilement seul : beside au-dessus au repos, anneau levé dès
     interaction (BgShellComponent.raiseRingAboveBesidePanels, redescendu
     par App.lowerShellRing au clic sur un panneau beside). */

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly drawer = inject(DrawerService);

  ngOnInit() {
    this.syncRouteDrawer();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.syncRouteDrawer());
  }

  private syncRouteDrawer() {
    /* Bords drawer = ceux du desktop, quelle que soit la largeur. */
    const path = this.router.url.split('?')[0];
    if (path.startsWith('/tasks/new') || path.endsWith('/edit')) {
      this.drawer.show('task-form', null, 'start');
    } else if (/^\/tasks\/\d+$/.test(path)) {
      this.drawer.show('task-detail', null, 'start');
    } else if (path === '/treeyear' || path === '/treeyear/') {
      this.drawer.show('slot', null, 'end');
    } else if (path.startsWith('/treeyear/skuad')) {
      this.drawer.show('skuad', null, 'end');
    } else if (path.startsWith('/treeyear/arena')) {
      this.drawer.show('challenge', null, 'end');
    }
  }
}
