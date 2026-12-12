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

/** Mode d'accueil persistant : 'dashboard' = tâches pleines, sinon home beside diagonale. */
const HOME_MODE_KEY = 'ty.home.mode.v1';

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
  readonly centerSpace = signal(false);
  /** Fond de l'Accueil spatial : /dashboard en mode centre (panneaux en
      anneau sur la scène stairs) occupe la zone blanche derrière les
      panneaux beside. Le graphe Jarvis ne reprend le couloir que si le
      centre est refermé (swap-ground) — jamais de cumul des deux fonds. */
  readonly particleBackgroundVisible = computed(() => this.preface.beside() && !this.centerSpace());
  /** Jeton STL R4V3 au centre exact du graphe Jarvis sur l'accueil beside :
      visible immédiatement dès le beside, sans séquence préalable. */
  readonly homeTokenVisible = computed(() => this.preface.beside());
  /** Continue déverrouille le carrousel même sans session. */
  private readonly ovniReleased = signal(false);

  /**
   * Accueil intuitif : hors mode beside (dashboard ou labo quitté), une
   * barre d'accès direct O.V.N.I. / Kanban reste toujours visible —
   * le spatial browsing ne doit jamais devenir sans retour.
   */
  readonly showHomeActions = computed(() => !this.preface.beside());
  private ovniPushed = false;

  openOvniFromHome(): void {
    this.ovni.unlock();
    this.ovniPushed = true;
    history.pushState({ ty: 'ovni' }, '', location.href);
  }

  goHomeDashboard(): void {
    this.setCenterSpace(false);
    this.ovni.close();
    this.ovniPushed = false;
    try {
      localStorage.setItem(HOME_MODE_KEY, 'dashboard');
    } catch {
      /* ignore */
    }
    void this.router.navigateByUrl('/dashboard');
  }

  /** Retour à la home beside diagonale (OVNI gauche / ToDoList droite) :
      /dashboard en mode centre sert de fond global dans la zone blanche,
      mode persistant effacé (le beside est le défaut au boot). */
  openHomeBeside(): void {
    try {
      localStorage.removeItem(HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    this.ovni.close();
    this.preface.showBeside();
    this.setCenterSpace(true);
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

  /** A1 : accès direct aux tâches sans passer par le laboratoire. */
  onPrefaceSkipLab(): void {
    this.analytics.track('lab_skipped_to_tasks');
    try {
      localStorage.setItem(HOME_MODE_KEY, 'dashboard');
    } catch {
      /* ignore */
    }
    this.ovniReleased.set(true);
    this.preface.parkAsCover();
    this.setCenterSpace(false);
    this.ovni.close();
    void this.router.navigateByUrl('/dashboard');
  }

  constructor() {
    // Télémétrie d'erreurs minimale (AUD-29) : message tronqué, aucune donnée perso.
    window.addEventListener('error', (ev) => {
      this.analytics.track('client_error', { msg: String(ev.message ?? 'error').slice(0, 80) });
    });
    // Home par défaut = composition beside diagonale décidée (OVNI gauche /
    // ToDoList droite, jeton STL centré entre les deux), même au retour —
    // sauf si l'utilisateur a explicitement choisi le dashboard tâches.
    let homeMode: string | null = null;
    try {
      homeMode = localStorage.getItem(HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    if (homeMode !== 'dashboard') {
      this.preface.showBeside();
      // Initialisation en Accueil spatial : la scène centre (/dashboard en
      // anneau sur l'arène stairs) est le fond global dès le premier paint.
      this.setCenterSpace(true);
    }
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

  /** Scène spatiale centre : signal + classe hôte toujours synchronisés,
      pour que le fond /dashboard de l'Accueil spatial suive le toggle. */
  private setCenterSpace(on: boolean): void {
    this.centerSpace.set(on);
    this.host.nativeElement.classList.toggle('ty-center-space', on);
  }

  toggleSpace() {
    this.setCenterSpace(!this.centerSpace());
  }

  closeCenter() {
    this.setCenterSpace(false);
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
