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
import { starConquestGalaxyRadius } from './star-conquest-ui-maturity.config';
import { StarConquestJarvisService } from './star-conquest-jarvis.service';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Fond plein écran Star Conquest — composant `particle-background` de
 * R4V3chain ENG migré dans TreeYear, derrière le jeton R4V3.
 *
 * Reprend le montage source (initWebGl / onSchedulerFrame / cerceau intro) :
 * - renderer alpha, DPR cap `ultra-low` (= 1), caméra fov 75 à `CAMERA_Z` ;
 * - `StarConquestWorld` + `StarConquestGraph` sur le catalogue source
 *   (`STAR_CONQUEST_MOCK_QUESTS` cloné), thème par défaut `agent-swarm` :
 *   les 5 galaxies sont posées sur l’anneau horizontal (tilt π/2) ;
 * - orbite horizontale parfaite autour du jeton R4V3 central : la phase
 *   interne du swarm est gelée (`driftSpeedMult: 0`), les galaxies sont
 *   posées sur le cercle horizontal (y = 0, centre = origine monde,
 *   projetée au centre écran là où le jeton d’accueil est garé), un
 *   halo doré visible matérialise cette trajectoire autour du token,
 *   et OrbitControls (zone de capture du couloir central) fait orbiter
 *   la caméra horizontalement autour du token — auto-rotation douce,
 *   glisser pour orbiter à la main, devant puis derrière le jeton ;
 * - layout par `layoutQuestsInBand` repris à chaque resize.
 *
 * Adaptations TreeYear (fond ToDoList, pas l'app R4V3chain) :
 * - viewport = fenêtre réelle (buffer + layout dynamiques, voir
 *   `star-conquest-viewport.util`) au lieu du buffer fixe 250×550 étiré ;
 * - canvas non interactif (`pointer-events: none`) : pas de joystick/pan,
 *   panneau/scanner de quête ni synchro Knowledge Graph — la couche réseau
 *   du graphe reste vide, comme avant le premier `syncKnowledgeGraph` source.
 *   Seule la zone de capture du couloir (OrbitControls ci-dessus) capte
 *   les pointeurs ; les panneaux et le jeton restent au-dessus ;
 * - monté à la racine (app.html) sous les panneaux inclinés, actif en
 *   beside autour du jeton central, détruit à l'entrée du laboratoire
 *   pour ne pas cumuler un contexte WebGL plein écran avec la scène stairs ;
 * - Jarvis (`star-conquest-jarvis.service`, Alt+J / Shell tapé) pilote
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
  @ViewChild('orbitCapture') private readonly orbitCaptureRef?: ElementRef<HTMLDivElement>;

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
  /** OrbitControls du graphe : orbite horizontale autour du jeton (origine). */
  private controls?: OrbitControls;
  /** Halo doré autour du token : trajectoire horizontale des galaxies. */
  private halo?: THREE.Group;
  private haloBaseR = 0;
  private readonly haloMats: { mat: THREE.MeshBasicMaterial | THREE.LineBasicMaterial; base: number }[] = [];

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.initWebGl();
    });
  }

  ngOnDestroy(): void {
    // Seul le port galaxie est débranché : voix + Alt+J appartiennent à App.
    this.jarvis.detachPort();
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    cancelAnimationFrame(this.resizeRafId);
    this.rafId = 0;
    this.resizeRafId = 0;
    window.removeEventListener('resize', this.onWindowResize);
    this.unbindContextSafety();
    this.controls?.dispose();
    this.controls = undefined;
    this.halo?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const mat = (obj as THREE.Mesh).material as THREE.Material | undefined;
      mat?.dispose?.();
    });
    this.halo = undefined;
    this.haloMats.length = 0;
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

      // Halo autour du jeton central : les galaxies circulent dessus,
      // dans le plan horizontal (y = 0) centré sur l’origine monde.
      this.halo = this.buildTokenHalo();
      this.world.root.add(this.halo);

      // Défaut source : `DEFAULT_QUEST_VISUALIZATION_MODE` = 'hybrid'.
      this.graph.setVisualizationMode('hybrid');
      this.graph.setGpuQuality(gpuQuality);
      // Orbite horizontale propre : phase du swarm figée, la caméra
      // orbite autour du token (OrbitControls) — voir l’en-tête.
      this.graph.setUniverse({
        ...starConquestUniverseTheme(DEFAULT_STAR_CONQUEST_UNIVERSE),
        driftSpeedMult: 0,
      });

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
        resetView: () => {
          this.world?.resetView(false);
          this.controls?.reset();
        },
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
      // Alt+J (parole Jarvis) : lié par App (toujours monté), pas par ce fond
      // conditionnel — sinon Jarvis meurt quand le graphe est démonté.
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
      this.bindGraphOrbit();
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
    if (this.halo && this.haloBaseR > 0) {
      const r = starConquestGalaxyRadius() * 0.62;
      const s = r / this.haloBaseR;
      this.halo.scale.set(s, 1, s);
      this.haloBaseR = r;
    }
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
   * Halo du graphe Jarvis : anneau horizontal (plan XZ, y = 0) centré sur
   * l’origine monde — là où le jeton R4V3 est garé au centre écran. Les
   * galaxies, posées sur le même cercle (tilt π/2), circulent dessus.
   */
  private buildTokenHalo(): THREE.Group {
    const r = starConquestGalaxyRadius() * 0.62;
    this.haloBaseR = r;
    const group = new THREE.Group();
    group.name = 'r4v3-token-halo';

    const torusMat = new THREE.MeshBasicMaterial({
      color: 0xd9b340,
      transparent: true,
      opacity: 0.5,
    });
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(r, Math.max(0.7, r * 0.004), 8, 180),
      torusMat,
    );
    torus.name = 'sc-token-halo-ring';
    torus.rotation.x = Math.PI / 2;
    torus.raycast = () => {};
    group.add(torus);
    this.haloMats.push({ mat: torusMat, base: 0.5 });

    const outerMat = new THREE.LineBasicMaterial({
      color: 0x5ea9dd,
      transparent: true,
      opacity: 0.18,
    });
    const pts: THREE.Vector3[] = [];
    const seg = 160;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r * 1.18, 0, Math.sin(a) * r * 1.18));
    }
    const outer = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      outerMat,
    );
    outer.name = 'sc-token-halo-outer';
    outer.raycast = () => {};
    group.add(outer);
    this.haloMats.push({ mat: outerMat, base: 0.18 });
    return group;
  }

  /**
   * OrbitControls du graphe Jarvis : la caméra orbite horizontalement
   * autour du jeton central (cible origine monde). Glisser dans le
   * couloir central orbite à la main ; auto-rotation douce au repos
   * (désactivée en `prefers-reduced-motion`, la boucle démarre alors
   * au premier drag). Pan et zoom désactivés : orbite pure.
   */
  private bindGraphOrbit(): void {
    const capture = this.orbitCaptureRef?.nativeElement;
    if (!capture || !this.camera || this.controls || this.disposed) return;
    void import('three/examples/jsm/controls/OrbitControls.js').then(({ OrbitControls }) => {
      if (this.disposed || !this.camera || this.controls) return;
      // Biais visuel 4D : caméra relevée (polaire ~1,25 rad, ~18° au-dessus
      // du plan horizontal) — l’anneau projeté devient une ellipse autour
      // du token : l’arc avant passe devant/en bas, l’arc arrière derrière/en haut.
      const polar = 1.25;
      this.camera.position.set(
        0,
        CAMERA_Z * Math.cos(polar),
        CAMERA_Z * Math.sin(polar),
      );
      this.camera.lookAt(0, 0, 0);
      const controls = new OrbitControls(this.camera, capture);
      controls.target.set(0, 0, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.autoRotate = !this.staticFrame;
      controls.autoRotateSpeed = 2.0;
      controls.rotateSpeed = 0.65;
      controls.minPolarAngle = 1.05;
      controls.maxPolarAngle = 2.05;
      controls.update();
      controls.saveState();
      this.controls = controls;
      controls.addEventListener('start', () => {
        if (this.staticFrame && !this.rafId && !this.disposed) {
          this.lastMs = performance.now();
          this.rafId = requestAnimationFrame(this.frame);
        }
      });
    });
  }

  /**
   * Boucle : `world.tick` -> caméra OrbitControls autour du token
   * (ou caméra monde tant que les contrôles ne sont pas montés) ->
   * `graph.tick` -> rendu. Le contenu ne tourne plus sur lui-même :
   * c’est la caméra qui orbite horizontalement autour du jeton.
   */
  private frame = (now: number): void => {
    if (this.disposed || this.contextLost || !this.scene || !this.camera || !this.renderer) {
      return;
    }
    const delta = this.lastMs ? now - this.lastMs : 16;
    this.lastMs = now;

    this.world?.tick(delta);
    if (this.controls) {
      this.controls.update();
    } else if (this.world) {
      this.world.applyToCamera(this.camera, this.camera.position.z);
    }
    const pulse = 0.82 + 0.18 * Math.sin(now * 0.0016);
    for (const h of this.haloMats) h.mat.opacity = h.base * pulse;
    this.world?.root.updateMatrixWorld(true);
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
