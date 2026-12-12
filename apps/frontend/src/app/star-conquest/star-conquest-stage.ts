import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import * as THREE from 'three';
import {
  STAR_CONQUEST_MOCK_QUESTS,
} from './star-conquest.mock';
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
} from './star-conquest-scale';
import { starConquestRenderSize } from './star-conquest-viewport.util';
import type { StarConquestGpuQuality } from './star-conquest-scale';

/**
 * Copie réelle du rendu Star Conquest de R4V3chain-en dans la préface
 * ToDoList TreeYear — pas l'adaptation synthétique autour du jeton
 * (`token-galaxy-ring.ts`, écran d'appel).
 *
 * Montage repris de `particle-background.ts` (initWebGl / onSchedulerFrame)
 * de la source, limité à l'affichage du graphe :
 * - renderer alpha, buffer fixe 250x550 (`starConquestRenderSize`), DPR cap
 *   du palier source (`ultra-low` = 1) ;
 * - caméra fov 75, aspect 250/550, `CAMERA_Z` (108, palier `product`) ;
 * - `StarConquestWorld` + `StarConquestGraph` sur le catalogue source
 *   (`STAR_CONQUEST_MOCK_QUESTS` cloné ; en source il est hydraté par la
 *   progression locale, ce qui ne change pas la disposition au repos) ;
 * - thème par défaut source `agent-swarm` : orbite `swarm-orbit` des 5
 *   galaxies sur le cercle incliné + anneau de structure `agent-swarm`
 *   (effets) — le « cercle » de la source, avec ses filaments, guides
 *   zodiacaux, fond aurore et étoiles de profondeur ;
 * - layout initial par `layoutQuestsInBand` + `applyPositions`, comme le
 *   passe structurelle de `relayoutBackground` de la source. Dans TreeYear,
 *   pas de smart bars ni de floor R4V3chain sur le DOM : la bande retombe
 *   sur les valeurs source par défaut (250x550, peek 220).
 *
 * Non porté (hors affichage du graphe) : joystick/pan, panneau/scanner de
 * quête, survol/clic, et la synchro Knowledge Graph (services backend
 * Peers/Blockchain de l'orchestrator source) — sans elle la couche réseau
 * du graphe reste vide, comme avant le premier `syncKnowledgeGraph`.
 * Pas de rotation « cerceau » : en source elle n'existe qu'en mode intro
 * `intro-feed-sc` ; ici `world.tick` garde le contenu à rotation 0.
 */
@Component({
  selector: 'app-star-conquest-stage',
  imports: [],
  templateUrl: './star-conquest-stage.html',
  styleUrl: './star-conquest-stage.css',
})
export class StarConquestStage implements OnDestroy {
  private readonly zone = inject(NgZone);
  @ViewChild('stage') private readonly stageRef?: ElementRef<HTMLDivElement>;

  private renderer?: THREE.WebGLRenderer;
  private canvas?: HTMLCanvasElement;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private world?: StarConquestWorld;
  private graph?: StarConquestGraph;
  private quests: StarQuest[] = [];
  private rafId = 0;
  private lastMs = 0;
  private disposed = false;

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initWebGl();
    });
  }

  ngOnDestroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.graph?.dispose();
    this.graph = undefined;
    this.camera?.clearViewOffset();
    if (this.world) {
      this.world.dispose();
      this.scene?.remove(this.world.root);
      this.world = undefined;
    }
    this.renderer?.dispose();
    this.renderer = undefined;
    this.canvas?.remove();
    this.canvas = undefined;
  }

  /** Reprend l'initialisation WebGL de `particle-background` (source). */
  private initWebGl(): void {
    const host = this.stageRef?.nativeElement;
    if (!host || this.disposed) {
      return;
    }

    try {
      const canvas = document.createElement('canvas');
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
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;

      this.renderer = renderer;
      this.canvas = canvas;
      const { width, height } = starConquestRenderSize();

      this.scene = new THREE.Scene();
      this.scene.background = null;
      this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 2000);
      this.camera.position.z = CAMERA_Z;

      this.renderer.setSize(width, height, false);
      this.renderer.sortObjects = false;
      const gpuQuality: StarConquestGpuQuality = 'ultra-low';
      const dpr =
        typeof window !== 'undefined'
          ? Math.min(window.devicePixelRatio || 1, starConquestDprCap(gpuQuality))
          : 1;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setClearColor(0x0d0630, 0);
      this.renderer.autoClear = true;

      canvas.style.display = 'block';
      canvas.style.background = 'transparent';
      canvas.setAttribute('data-star-conquest', 'canvas');
      canvas.setAttribute('data-sc-tier', STAR_CONQUEST_SCALE_TIER);
      canvas.setAttribute('aria-label', 'Star Conquest neural universe');
      host.replaceChildren(canvas);

      this.world = new StarConquestWorld();
      this.scene.add(this.world.root);
      this.quests = STAR_CONQUEST_MOCK_QUESTS.map(cloneStarQuest);
      this.graph = new StarConquestGraph(this.quests);
      this.world.attachContent(this.graph.group);
      this.graph.clearJoystickExclusion();

      // Défaut source : `DEFAULT_QUEST_VISUALIZATION_MODE` = 'hybrid'.
      this.graph.setVisualizationMode('hybrid');
      this.graph.setGpuQuality(gpuQuality);
      this.graph.setUniverse(
        starConquestUniverseTheme(DEFAULT_STAR_CONQUEST_UNIVERSE),
      );
      this.relayout();
      requestAnimationFrame(() => {
        if (this.disposed) return;
        this.relayout();
        requestAnimationFrame(() => {
          if (this.disposed) return;
          this.relayout();
        });
      });

      this.renderFrame();
      this.lastMs = performance.now();
      this.rafId = requestAnimationFrame(this.frame);
    } catch (error) {
      console.error('[star-conquest-stage] Unable to initialize.', error);
    }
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

  /** Boucle source : `world.tick` -> caméra monde -> `graph.tick` -> rendu. */
  private frame = (now: number): void => {
    if (this.disposed || !this.scene || !this.camera || !this.renderer) {
      return;
    }
    const delta = this.lastMs ? now - this.lastMs : 16;
    this.lastMs = now;

    this.world?.tick(delta);
    this.world?.root.updateMatrixWorld(true);
    if (this.world) {
      this.world.applyToCamera(this.camera, this.camera.position.z);
    }
    this.graph?.tick(delta, this.camera);
    this.renderer.render(this.scene, this.camera);

    this.rafId = requestAnimationFrame(this.frame);
  };

  private renderFrame(): void {
    if (!this.scene || !this.camera || !this.renderer) {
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
}
