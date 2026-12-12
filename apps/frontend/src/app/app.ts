import { Component, ElementRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AnalyticsService } from './core/services/analytics.service';
import { AuthService } from './core/services/auth.service';
import { SpatialBus } from './core/services/spatial-bus.service';
import {
  SpatialNode,
  StairsCanvasComponent,
} from './shared/components/stairs-canvas/stairs-canvas.component';
import { TaskVirtualComponent } from './shared/components/task-virtual/task-virtual.component';
import { OrganismSelectDrawer } from './organism-select/organism-select-drawer';
import { OvniEntryService } from './organism-select/ovni-entry.service';
import { TodolistPreface } from './preface/todolist-preface';
import { PrefaceEntryService } from './preface/preface-entry.service';
import { ParticleBackgroundComponent } from './star-conquest/particle-background';
import { R4v3HomeTokenComponent } from './star-conquest/r4v3-home-token';

/**
 * Accueil Spatial = vue UNIQUE conservée.
 * L'ancienne vue secondaire « TreeYear Kanban » (dashboard plat, centre
 * éteint, sol masqué) est fusionnée dedans : le /dashboard — dont le
 * panneau tâches/Kanban — vit en permanence en anneau autour du sol
 * PillzBot (stairs-canvas), toujours visible dans son ellipse.
 * L'ancienne clé de mode persistant est nettoyée au boot, jamais relue.
 */
const LEGACY_HOME_MODE_KEY = 'ty.home.mode.v1';

@Component({
  imports: [RouterOutlet, StairsCanvasComponent, TaskVirtualComponent, OrganismSelectDrawer, TodolistPreface, ParticleBackgroundComponent, R4v3HomeTokenComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly spatial = inject(SpatialBus);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  private readonly auth = inject(AuthService);
  readonly ovni = inject(OvniEntryService);
  readonly preface = inject(PrefaceEntryService);
  /** Toujours ON : le centre spatial ne s'éteint plus — c'est la vue
      unique, le sol PillzBot reste visible en permanence. */
  readonly centerSpace = signal(true);
  /** Fond de l'Accueil spatial : /dashboard en mode centre (panneaux en
      anneau sur la scène stairs, Kanban fusionné inclus) occupe la zone
      blanche derrière les panneaux beside. Le centre ne se referme plus
      (swap-ground supprimé) : le graphe Jarvis ne reprend jamais le
      couloir en cumul — jamais de cumul des deux fonds. */
  readonly particleBackgroundVisible = computed(() => this.preface.beside() && !this.centerSpace());
  /** Jeton STL R4V3 au centre exact du graphe Jarvis sur l'accueil beside :
      visible immédiatement dès le beside, sans séquence préalable. */
  readonly homeTokenVisible = computed(() => this.preface.beside());
  /** Continue déverrouille le carrousel même sans session. */
  private readonly ovniReleased = signal(false);

  /**
   * Accueil intuitif : les boutons restants restent TOUJOURS visibles,
   * centrés en bas de l'écran (zone blanche accessible) — jamais cachés
   * derrière les panneaux Choose Your O.V.N.I. / ToDoList. Il n'y a plus
   * de bascule Kanban ↔ spatial : une seule vue, l'Accueil spatial, avec
   * le Kanban fusionné dans son panneau tâches en anneau.
   */
  readonly showHomeActions = computed(() => true);
  private ovniPushed = false;

  openOvniFromHome(): void {
    this.ovni.unlock();
    this.ovniPushed = true;
    history.pushState({ ty: 'ovni' }, '', location.href);
  }

  /** Retour à l'unique Accueil spatial : composition beside diagonale
      (OVNI gauche / ToDoList droite) sur le sol toujours visible, le
      /dashboard en anneau servant de fond global dans la zone blanche.
      Le Kanban n'est plus une vue séparée : il est fusionné dans cette
      même scène (panneau tâches de l'anneau, déplié dès que le beside
      est parqué en cover via onPrefaceSkipLab). */
  openHomeBeside(): void {
    this.ovni.close();
    this.ovniPushed = false;
    this.preface.showBeside();
    this.setCenterSpace();
  }

  /**
   * Raccourci global N : nouvelle tâche (route gardée → formulaire drawer
   * via syncRouteDrawer, ou login si anonyme). Hors champs de saisie.
   */
  @HostListener('window:keydown', ['$event'])
  onShortcutKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if ((event.key === 'n' || event.key === 'N') && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      void this.router.navigateByUrl('/tasks/new');
    }
  }

  /** Bouton retour navigateur : referme le laboratoire plutôt que de quitter l'app. */
  @HostListener('window:popstate')
  onPopState(): void {
    if (this.ovni.open()) {
      this.ovniPushed = false;
      this.ovni.close();
    }
  }

  /** A1 : accès direct aux tâches sans passer par le laboratoire.
      « Passer le labo » affiche TOUJOURS la bonne scène — l'Accueil
      spatial complet, la même en permanence partout : beside parqué en
      cover (panneaux en anneau interactifs, Kanban fusionné inclus),
      centre spatial forcé ON, sol PillzBot plein cadre toujours visible
      (PillzBot, R4V3tokens posés sur le quadrillage, paliers à passer),
      jamais la vue plate secondaire ni le sol rogné/gelé. */
  onPrefaceSkipLab(): void {
    this.analytics.track('lab_skipped_to_tasks');
    this.ovniReleased.set(true);
    this.preface.parkAsCover();
    this.setCenterSpace();
    this.ovni.close();
    void this.router.navigateByUrl('/dashboard');
  }

  constructor() {
    // Télémétrie d'erreurs minimale (AUD-29) : message tronqué, aucune donnée perso.
    window.addEventListener('error', (ev) => {
      this.analytics.track('client_error', { msg: String(ev.message ?? 'error').slice(0, 80) });
    });
    // Vue unique = Accueil spatial, toujours : composition beside
    // diagonale au boot (OVNI gauche / ToDoList droite, jeton STL centré
    // entre les deux) sur le sol PillzBot, centre spatial actif dès le
    // premier paint. L'ancien mode « dashboard plat » (Kanban secondaire)
    // est abandonné : clé legacy nettoyée, jamais relue.
    try {
      localStorage.removeItem(LEGACY_HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    this.preface.showBeside();
    this.setCenterSpace();
    effect(() => {
      if (!this.preface.beside()) return;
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

  /** Scène spatiale centre PERMANENTE : signal + classe hôte toujours
      synchronisés, jamais désactivés. Il n'y a plus de repli vers la vue
      plate secondaire — le sol (stairs-canvas, ellipse) reste visible
      dans l'Accueil spatial unique, Kanban fusionné dans son anneau. */
  private setCenterSpace(): void {
    this.centerSpace.set(true);
    this.host.nativeElement.classList.add('ty-center-space');
  }

  /** Quitter la scène virtuelle (task-virtual) ne ferme plus le centre :
      on reste dans l'Accueil spatial, sol toujours visible. */
  closeCenter() {
    this.setCenterSpace();
  }

  /** Session ouverte ou Continue : le carrousel O.V.N.I. devient sélectionnable. */
  onPrefaceProceed(): void {
    this.analytics.track('preface_continue');
    this.ovniReleased.set(true);
    if (this.preface.beside()) {
      this.ovni.unlock();
      return;
    }
    this.preface.parkAsCover();
    this.setCenterSpace();
    this.ovni.unlock();
    this.ovni.reveal();
    this.ovni.arrive();
  }

  onChimeraChosen(_id: string): void {
    this.ovni.close();
  }

  onChimeraClosed(): void {
    this.ovniPushed = false;
    this.ovni.close();
  }
}
