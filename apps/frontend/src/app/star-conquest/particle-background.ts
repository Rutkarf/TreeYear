import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import * as THREE from 'three';
import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';
import { cloneStarQuest, type StarQuest } from './star-conquest.model';
import { StarConquestGraph } from './star-conquest-graph';
import { StarConquestWorld, CAMERA_Z } from './star-conquest-world';
import {
  layoutQuestsInBand,
  measurePlayableBand,
  readFloorPeekPx,
} from './star-conquest-layout';
import {
  DEFAULT_STAR_CONQUEST_UNIVERSE,
  starConquestUniverseTheme,
} from './star-conquest-universes.config';
import {
  STAR_CONQUEST_SCALE_TIER,
  starConquestDprCap,
  type StarConquestGpuQuality,
} from './star-conquest-scale';
import { starConquestRenderSize } from './star-conquest-viewport.util';
import { StarConquestJarvisService } from './star-conquest-jarvis.service';

/**
 * Fond plein écran Star Conquest — composant `particle-background` de
 * R4V3chain ENG migré dans TreeYear, derrière le jeton R4V3.
 *
 * Reprend le montage source (initWebGl / onSchedulerFrame / cerceau intro) :
 * - renderer alpha, DPR cap `ultra-low` (= 1), caméra fov 75 à `CAMERA_Z` ;
 * - `StarConquestWorld` + `StarConquestGraph` sur le catalogue source
 *   (`STAR_CONQUEST_MOCK_QUESTS` cloné), thème par défaut `agent-swarm` :
 *   les 5 galaxies voyagent sur le cercle incliné (effet du thème) ;
 * - cerceau intro ENG toujours actif : `world.content.rotation.y`
 *   counter-rotatif à 0,22 rad/s — les constellations passent devant
 *   puis derrière le token, en boucle, autour de son axe Y ;
 * - layout par `layoutQuestsInBand` repris à chaque resize.
 *
 * Adaptations TreeYear (fond ToDoList, pas l'app R4V3chain) :
 * - viewport = fenêtre réelle (buffer + layout dynamiques, voir
 *   `star-conquest-viewport.util`) au lieu du buffer fixe 250×550 étiré ;
 * - fond non interactif (`pointer-events: none`) : pas de joystick/pan,
 *   panneau/scanner de quête ni synchro Knowledge Graph — la couche réseau
 *   du graphe reste vide, comme avant le premier `syncKnowledgeGraph` source ;
 * - monté à la racine (app.html) sous les panneaux inclinés, actif pendant
 *   la scène du jeton (appel + beside), détruit à l'entrée du laboratoire
 *   pour ne pas cumuler un contexte WebGL plein écran avec la scène stairs ;
 * - Jarvis (`star-conquest-jarvis.service`, Alt+J / « Jarvis, … ») pilote
 *   focus, univers, modes et conquêtes via les API publiques du graphe —
 *   aucun changement visuel, la galaxie reste celle ci-dessus au repos.
 */
@Component({
  selector: 'app-particle-background',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './particle-background.html',
  styleUrl: './particle-background.css',
})
export class ParticleBackgroundComponent implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly jarvis = inject(StarConquestJarvisService);
  @ViewChild('scCanvas') private readonly canvasRef?: ElementRef<HTMLCanvasElement>;

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private world?: StarConquestWorld;
  private graph?: StarConquestGraph;
  private quests: StarQuest[] = [];
  private rafId = 0;
  private resizeRafId = 0;
  private lastMs = 0;
  private disposed = false;
  private contextLost = false;
  private staticFrame = false;
  /** Cerceau intro ENG : rotation Y inverse du spin du token. */
  private hoopRad = 0;

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initWebGl();
    });
  }

  ngOnDestroy(): void {
    this.jarvis.detach();
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    cancelAnimationFrame(this.resizeRafId);
    this.rafId = 0;
    this.resizeRafId = 0;
    window.removeEventListener('resize', this.onWindowResize);
    this.unbindContextSafety();
    this.graph?.dispose();
    this.graph = undefined;
    this.camera?.clearViewOffset();
    if (this.world) {
      this.world.dispose();
      this.scene?.remove(this.world.root);
      this.world = undefined;
    }
    try {
      this.renderer?.forceContextLoss();
    } catch {
      /* contexte déjà perdu */
    }
    this.renderer?.dispose();
    this.renderer = undefined;
  }

  /** Reprend l'initialisation WebGL de `particle-background` (source ENG). */
  private initWebGl(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || this.disposed) {
      return;
    }

    try {
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        depth: true,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false,
      });
      renderer.shadowMap.enabled = false;

      this.renderer = renderer;
      const { width, height } = starConquestRenderSize();

      this.scene = new THREE.Scene();
      this.scene.background = null;
      this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 2000);
      this.camera.position.z = CAMERA_Z;

      this.renderer.setSize(width, height, false);
      this.renderer.sortObjects = false;
      const gpuQuality: StarConquestGpuQuality = 'ultra-low';
      this.renderer.setPixelRatio(this.dprCap(gpuQuality));
      this.renderer.setClearColor(0x0d0630, 0);
      this.renderer.autoClear = true;

      canvas.setAttribute('data-star-conquest', 'particle-background');
      canvas.setAttribute('data-sc-tier', STAR_CONQUEST_SCALE_TIER);

      this.world = new StarConquestWorld();
      this.scene.add(this.world.root);
      this.quests = STAR_CONQUEST_MOCK_QUESTS.map(cloneStarQuest);
      this.graph = new StarConquestGraph(this.quests);
      this.world.attachContent(this.graph.group);
      this.graph.clearJoystickExclusion();

      // Défaut source : `DEFAULT_QUEST_VISUALIZATION_MODE` = 'hybrid'.
      this.graph.setVisualizationMode('hybrid');
      this.graph.setGpuQuality(gpuQuality);
      this.graph.setUniverse(starConquestUniverseTheme(DEFAULT_STAR_CONQUEST_UNIVERSE));

      // Jarvis : logique seule sur l'API publique du graphe existant —
      // aucun visuel (shader, layout, thème par défaut) n'est modifié.
      this.jarvis.attach({
        quests: () => this.quests,
        focusQuest: (id) => {
          this.graph?.setFocus(id);
          if (id) this.graph?.pulseFocus();
        },
        setUniverse: (id) => this.graph?.setUniverse(starConquestUniverseTheme(id)),
        setVisualizationMode: (mode) => this.graph?.setVisualizationMode(mode),
        resetView: () => this.world?.resetView(false),
        completeQuest: (id) => {
          const quest = this.quests.find((q) => q.id === id);
          if (!quest) return 'missing';
          if (quest.status === 'completed') return 'already-claimed';
          if (quest.status === 'locked') return 'locked';
          if (quest.status === 'future') return 'future';
          quest.status = 'completed';
          this.graph?.applyQuestStatuses(this.quests);
          return 'ok';
        },
        currentUniverseId: () =>
          this.graph?.getUniverse().id ?? DEFAULT_STAR_CONQUEST_UNIVERSE,
        currentVizMode: () => this.graph?.getVisualizationMode() ?? 'hybrid',
        currentQuestId: () => this.graph?.getFocusId() ?? null,
      });
      this.jarvis.bindToggleKey();
      this.relayout();
      requestAnimationFrame(() => {
        if (this.disposed) return;
        this.relayout();
        requestAnimationFrame(() => {
          if (this.disposed) return;
          this.relayout();
          this.renderFrame();
        });
      });

      this.bindContextSafety(canvas);
      window.addEventListener('resize', this.onWindowResize, { passive: true });

      this.staticFrame =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.renderFrame();
      if (!this.staticFrame) {
        this.lastMs = performance.now();
        this.rafId = requestAnimationFrame(this.frame);
      }
    } catch (error) {
      console.error('[particle-background] Unable to initialize.', error);
    }
  }

  private dprCap(quality: StarConquestGpuQuality): number {
    return typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, starConquestDprCap(quality))
      : 1;
  }

  private onWindowResize = (): void => {
    if (this.resizeRafId || this.disposed) return;
    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = 0;
      this.applyRendererSize();
    });
  };

  /** Resize source (`applyFixedRendererSize`) : taille fenêtre + relayout. */
  private applyRendererSize(): void {
    if (!this.camera || !this.renderer || this.disposed) return;
    const { width, height } = starConquestRenderSize();
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.dprCap('ultra-low'));
    this.renderer.setSize(width, height, false);
    this.relayout();
    if (this.staticFrame) this.renderFrame();
  }

  /** Reprend la passe structurelle de `relayoutBackground` (source). */
  private relayout(): void {
    if (!this.camera || !this.graph || this.disposed) {
      return;
    }
    const band = measurePlayableBand(readFloorPeekPx());
    this.world?.clearVerticalScreenAnchor();
    layoutQuestsInBand(this.quests, band, this.camera, 0);
    this.graph.applyPositions(this.quests);
    this.graph.setSafeScreenBand(
      band.topPx,
      Math.max(band.topPx + 40, band.bottomPx),
      band.worldLeftPx,
      band.worldRightPx,
    );
  }

  /**
   * Boucle source : `world.tick` -> cerceau intro -> caméra monde ->
   * `graph.tick` -> rendu. Le cerceau ENG ne tournait qu'en `intro-feed-sc` ;
   * ici il est permanent : c'est ce qui fait graviter l'arceau autour du token.
   */
  private frame = (now: number): void => {
    if (this.disposed || this.contextLost || !this.scene || !this.camera || !this.renderer) {
      return;
    }
    const delta = this.lastMs ? now - this.lastMs : 16;
    this.lastMs = now;
    const dt = Math.min(0.05, delta / 1000);

    this.world?.tick(delta);
    // tickIntroCounterSpin (source) : même axe Y que le spin token, sens inverse.
    this.hoopRad += 0.22 * dt;
    this.world?.content.rotation.set(0, -this.hoopRad, 0);
    this.world?.root.updateMatrixWorld(true);
    if (this.world) {
      this.world.applyToCamera(this.camera, this.camera.position.z);
    }
    this.graph?.tick(delta, this.camera);
    this.renderer.render(this.scene, this.camera);

    this.rafId = requestAnimationFrame(this.frame);
  };

  private renderFrame(): void {
    if (this.disposed || this.contextLost || !this.scene || !this.camera || !this.renderer) {
      return;
    }
    this.camera.clearViewOffset();
    this.renderer.setScissorTest(false);
    const w = this.renderer.domElement.width;
    const h = this.renderer.domElement.height;
    if (w > 0 && h > 0) {
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setScissor(0, 0, w, h);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.renderFrame();
    if (!this.staticFrame && !this.disposed) {
      this.lastMs = performance.now();
      this.rafId = requestAnimationFrame(this.frame);
    }
  };

  private bindContextSafety(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindContextSafety(): void {
    const canvas = this.canvasRef?.nativeElement;
    canvas?.removeEventListener('webglcontextlost', this.onContextLost);
    canvas?.removeEventListener('webglcontextrestored', this.onContextRestored);
  }
}
