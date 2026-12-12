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
import { AgeCallGate } from './shared/age-call-gate/age-call-gate';
import { AgeGateService } from './shared/age-call-gate/age-gate.service';
import { OrganismSelectDrawer } from './organism-select/organism-select-drawer';
import { OvniEntryService } from './organism-select/ovni-entry.service';
import { TodolistPreface } from './preface/todolist-preface';
import { PrefaceEntryService } from './preface/preface-entry.service';
import { ParticleBackgroundComponent } from './star-conquest/particle-background';

/** Mode d'accueil persistant : 'dashboard' = tâches pleines, sinon home beside diagonale. */
const HOME_MODE_KEY = 'ty.home.mode.v1';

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
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  private readonly auth = inject(AuthService);
  readonly ovni = inject(OvniEntryService);
  readonly preface = inject(PrefaceEntryService);
  readonly centerSpace = signal(false);
  /** Fond galactique ENG autour du jeton : scène d'appel + panneaux beside,
      détruit dès l'entrée au laboratoire (pas de cumul avec la scène stairs). */
  readonly particleBackgroundVisible = computed(() => this.age.active() || this.preface.beside());
  /** Continue déverrouille le carrousel même sans session. */
  private readonly ovniReleased = signal(false);

  /**
   * Accueil intuitif : hors mode beside (gate passée ou labo quitté), une
   * barre d'accès direct O.V.N.I. / Kanban reste toujours visible —
   * le spatial browsing ne doit jamais devenir sans retour.
   */
  readonly showHomeActions = computed(() => !this.age.active() && !this.preface.beside());
  private ovniPushed = false;

  openOvniFromHome(): void {
    this.ovni.unlock();
    this.ovniPushed = true;
    history.pushState({ ty: 'ovni' }, '', location.href);
  }

  goHomeDashboard(): void {
    this.ovni.close();
    this.ovniPushed = false;
    try {
      localStorage.setItem(HOME_MODE_KEY, 'dashboard');
    } catch {
      /* ignore */
    }
    void this.router.navigateByUrl('/dashboard');
  }

  /** Retour à la home beside diagonale (OVNI gauche / ToDoList droite), mode persistant effacé. */
  openHomeBeside(): void {
    try {
      localStorage.removeItem(HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    this.ovni.close();
    this.preface.showBeside();
  }

  /**
   * Raccourci global N : nouvelle tâche (route gardée → formulaire drawer
   * via syncRouteDrawer, ou login si anonyme). Hors champs de saisie.
   */
  @HostListener('window:keydown', ['$event'])
  onShortcutKeydown(event: KeyboardEvent): void {
    if (this.age.active()) return;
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
    this.ovni.close();
    void this.router.navigateByUrl('/dashboard');
  }

  constructor() {
    // Télémétrie d'erreurs minimale (AUD-29) : message tronqué, aucune donnée perso.
    window.addEventListener('error', (ev) => {
      this.analytics.track('client_error', { msg: String(ev.message ?? 'error').slice(0, 80) });
    });
    // Home par défaut = composition beside diagonale décidée (OVNI gauche /
    // ToDoList droite, biais + corridor), même au retour (gate persistée) —
    // sauf si l'utilisateur a explicitement choisi le dashboard tâches.
    let homeMode: string | null = null;
    try {
      homeMode = localStorage.getItem(HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    if (this.age.active() || homeMode !== 'dashboard') this.preface.showBeside();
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
    this.analytics.track('preface_continue');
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
    this.ovniPushed = false;
    this.ovni.close();
    this.age.end();
  }
}
