import { Component, ElementRef, HostListener, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AnalyticsService } from './core/services/analytics.service';
import { AuthService } from './core/services/auth.service';
import { DrawerService } from './core/services/drawer.service';
import { SpatialBus } from './core/services/spatial-bus.service';
import {
  SpatialNode,
  StairsCanvasComponent,
} from './shared/components/stairs-canvas/stairs-canvas.component';
import { OrganismSelectDrawer } from './organism-select/organism-select-drawer';
import { OvniEntryService } from './organism-select/ovni-entry.service';
import { TodolistPreface } from './preface/todolist-preface';
import { PrefaceEntryService } from './preface/preface-entry.service';
import { ParticleBackgroundComponent } from './star-conquest/particle-background';
import { StarConquestJarvisService } from './star-conquest/star-conquest-jarvis.service';

/**
 * Accueil Spatial = vue UNIQUE conservée.
 * L'ancienne vue secondaire « TreeYear Kanban » (dashboard plat, centre
 * éteint, sol masqué) est fusionnée dedans : le /dashboard — dont le
 * panneau tâches/Kanban — vit en permanence en anneau autour du sol
 * PillzBot (stairs-canvas), toujours visible dans son ellipse.
 * L'ancienne clé de mode persistant est nettoyée au boot, jamais relue.
 */
const LEGACY_HOME_MODE_KEY = 'ty.home.mode.v1';
/** Ancien « Passer le labo — mes tâches » (bouton retiré du choix O.V.N.I.) :
    clé persistée historiquement — encore relue au boot pour les sessions
    existantes (beside parqué en cover), purgée par Reset Spatial. */
const LAB_SKIPPED_KEY = 'ty-lab-skipped.v1';
/** Événement global du bouton « Accueil spatial » : chaque composant
 *  déplaçable/inclinable y remet sa géométrie initiale de slot. */
const HOME_RESET_EVENT = 'ty-home-reset-view';
/** Préfixes localStorage des placements persistés (panneaux beside/drawer
 *  + shells de l'anneau) — purgés au reset pour qu'aucune instance
 *  recréée ensuite ne restaure une vieille position. */
const PLACEMENT_STORAGE_PREFIXES = [
  'ty-dragtilt:',
  'ty-shell-free:',
  'ty-shell-tilt:',
  'ty-shell-translate:',
];
/** Cibles intéractives des panneaux beside : un clic dessus reste un clic
    beside (l'anneau redescend), un clic sur le fond lève l'anneau. */
const BESIDE_INTERACTIVE =
  'button, a, input, select, textarea, label, summary, [role="button"], [role="dialog"], [tabindex], canvas, .task-item, .ty-board__card, .ty-edge-handle';

@Component({
  imports: [RouterOutlet, StairsCanvasComponent, OrganismSelectDrawer, TodolistPreface, ParticleBackgroundComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly spatial = inject(SpatialBus);
  private readonly jarvis = inject(StarConquestJarvisService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  private readonly auth = inject(AuthService);
  private readonly drawer = inject(DrawerService);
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
  private seenResetSeq = 0;
  @ViewChild('stairsCanvas') private stairsCanvas?: StairsCanvasComponent;

  /** Retour à l'unique Accueil spatial : composition beside diagonale
      (OVNI gauche / ToDoList droite) sur le sol toujours visible, le
      /dashboard en anneau servant de fond global dans la zone blanche.
      Le Kanban n'est plus une vue séparée : il est fusionné dans cette
      même scène (panneau tâches de l'anneau, déplié dès que le beside
      est parqué en cover). */
  openHomeBeside(): void {
    this.analytics.track('home_view_reset');
    this.ovni.close();
    this.ovniPushed = false;
    try {
      localStorage.removeItem(LAB_SKIPPED_KEY);
    } catch {
      /* ignore */
    }
    // Bouton de réinitialisation de la vue : si l'utilisateur a trop
    // déplacé/incliné les panneaux, on revient à la composition initiale
    // (celle du premier affichage de l'Accueil spatial), puis on la réaffiche.
    this.resetPlacements();
    this.preface.showBeside();
    this.setCenterSpace();
  }

  /**
   * Reset complet des placements de l'Accueil spatial :
   * 1. purge localStorage des positions/inclinaisons persistées (avant
   *    tout re-rendu : les instances recréées ne restaurent rien) ;
   * 2. instances vivantes via HOME_RESET_EVENT — shells de l'anneau
   *    (BgShell.resetToSlot) et panneaux beside/drawer (DragTilt.resetAll)
   *    reviennent à leur géométrie initiale de slot/thème ;
   * 3. scène sol : caméra cadrée sur le bloc 0, incarnation/build/orbite
   *    coupés, PillzBot (l'O.V.N.I.) reposé sur le bloc 0 (00:00) ;
   * 4. anneau revenu à son z initial (plus de surélévation beside).
   * Ne touche ni à la session, ni aux données, ni à la chimère choisie.
   */
  private resetPlacements(): void {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && PLACEMENT_STORAGE_PREFIXES.some((p) => key.startsWith(p))) keys.push(key);
      }
      keys.forEach((key) => localStorage.removeItem(key));
    } catch {
      /* stockage indisponible : le reset en mémoire suffit */
    }
    window.dispatchEvent(new Event(HOME_RESET_EVENT));
    this.stairsCanvas?.resetHomeView();
    this.lowerShellRing();
  }

  /**
   * Engrenage de l'accès rapide (à droite d'« Accueil spatial ») : ouvre le
   * panneau Settings du drawer quand une session est ouverte. Anonyme :
   * la page de connexion, le drawer n'étant monté que dans le shell.
   */
  openSettingsDrawer(): void {
    this.analytics.track('settings_open');
    if (!this.auth.isLoggedIn()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    this.drawer.show('settings', null, 'end');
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

  constructor() {
    // Jarvis global : Alt+J (Jarvis parle/se tait) lié ici (App toujours monté), jamais
    // par le fond galactique conditionnel — la voix survit à son démontage.
    this.jarvis.bindToggleKey();
    // Télémétrie d'erreurs minimale (AUD-29) : message tronqué, aucune donnée perso.
    window.addEventListener('error', (ev) => {
      this.analytics.track('client_error', { msg: String(ev.message ?? 'error').slice(0, 80) });
    });
    // Vue unique = Accueil spatial, toujours : composition beside
    // diagonale au boot (OVNI gauche / ToDoList droite, couloir central
    // libre sur le sol PillzBot), centre spatial actif dès le
    // premier paint. L'ancien mode « dashboard plat » (Kanban secondaire)
    // est abandonné : clé legacy nettoyée, jamais relue.
    try {
      localStorage.removeItem(LEGACY_HOME_MODE_KEY);
    } catch {
      /* ignore */
    }
    let labSkipped = false;
    try {
      labSkipped = localStorage.getItem(LAB_SKIPPED_KEY) === '1';
    } catch {
      /* ignore */
    }
    if (labSkipped) {
      this.ovniReleased.set(true);
      this.preface.parkAsCover();
    } else {
      this.preface.showBeside();
    }
    this.setCenterSpace();
    effect(() => {
      if (!this.preface.beside()) return;
      if (this.auth.isLoggedIn() || this.ovniReleased()) this.ovni.unlock();
      else this.ovni.showSmoked();
    });
    // Jarvis « reset spatial » : même chemin que le bouton Reset Spatial.
    effect(() => {
      const tick = this.spatial.resetTick();
      if (!tick || tick.seq === this.seenResetSeq) return;
      this.seenResetSeq = tick.seq;
      this.openHomeBeside();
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

  /** Clic/focus sur un CONTROLE beside (O.V.N.I. ou préface) : l'anneau
      (/dashboard Tasks/Chat/Championship) redescend derrière eux — il ne
      repasse au premier plan qu'à la prochaine interaction avec lui
      (BgShellComponent.raiseRingAboveBesidePanels). Un clic sur le FOND
      d'un panneau beside (zone non intéractive qui recouvre la navbar ou
      Championship) lève au contraire l'anneau : ces contrôles entièrement
      couverts ne pouvaient jamais recevoir leur premier pointerdown, donc
      souris comme tactile les croyaient morts. Le clic (pas le
      pointerdown) évite de lever l'anneau pendant un scroll tactile du
      panneau : un drag annule le clic. */
  lowerShellRing(): void {
    const ring = document.querySelector('app-shell') as HTMLElement | null;
    ring?.style.removeProperty('z-index');
  }

  onBesidePointerDown(ev: Event): void {
    if (this.isBesideInteractive(ev)) this.lowerShellRing();
  }

  onBesideClick(ev: Event): void {
    if (this.isBesideInteractive(ev)) return;
    if (!this.preface.beside() && !document.querySelector('.ty-preface--beside, .fond--beside')) return;
    const ring = document.querySelector('app-shell') as HTMLElement | null;
    /* 'important' : doit rester prioritaire sur le palier tablette/mobile
       de styles.css (anneau à 10012 !important sous 1200px, sinon ce
       lever deviendrait inopérant aux petites largeurs). */
    if (ring) ring.style.setProperty('z-index', '31000', 'important');
  }

  private isBesideInteractive(ev: Event): boolean {
    const target = ev.target as HTMLElement | null;
    return !!target?.closest?.(BESIDE_INTERACTIVE);
  }
}
