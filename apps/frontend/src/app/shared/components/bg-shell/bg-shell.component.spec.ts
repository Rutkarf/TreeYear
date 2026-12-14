import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BgShellComponent, type BgShellSlot } from './bg-shell.component';

/**
 * Accès aux champs/méthodes privés : on ne monte pas la vue, on stubbe
 * les métriques de l'hôte (offsetWidth/Height, getBoundingClientRect —
 * toujours 0 en jsdom) puis on exerce measureBox/clamp/restore.
 */
interface BgShellPrivates {
  width: number;
  height: number;
  originLeft: number;
  originTop: number;
  free: boolean;
  measureBox(): { left: number; top: number; width: number; height: number };
  clampToViewport(): void;
  restoreFreePos(): void;
}

function pri(component: BgShellComponent): BgShellPrivates {
  return component as unknown as BgShellPrivates;
}

function stubWindow(w: number, h: number): void {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
}

function stubHostBox(el: HTMLElement, width: number, height: number): void {
  Object.defineProperty(el, 'offsetWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true });
  el.getBoundingClientRect = () =>
    ({
      left: 100,
      top: 10,
      width,
      height,
      right: 100 + width,
      bottom: 10 + height,
      x: 100,
      y: 10,
      toJSON: () => {},
    }) as DOMRect;
}

describe('BgShell — la topbar (north) garde sa taille de base au déplacement', () => {
  const origW = window.innerWidth;
  const origH = window.innerHeight;
  let spatialRoot: HTMLElement | null = null;

  beforeEach(async () => {
    localStorage.clear();
    stubWindow(1600, 900);
    await TestBed.configureTestingModule({
      imports: [BgShellComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    stubWindow(origW, origH);
    spatialRoot?.remove();
    spatialRoot = null;
    localStorage.clear();
  });

  function create(slot: BgShellSlot, width: number, height: number): BgShellPrivates {
    const fixture = TestBed.createComponent(BgShellComponent);
    const component = fixture.componentInstance;
    component.slot = slot;
    stubHostBox(fixture.nativeElement as HTMLElement, width, height);
    return pri(component);
  }

  it('measureBox conserve la pleine largeur fine de la topbar (pas de plafond 256px)', () => {
    // Base nord : min(72vw, 70rem) à 1600px de viewport = 1120, hauteur ~64.
    const priv = create('north', 1120, 64);
    const box = priv.measureBox();
    expect(box.width).toBe(1120);
    expect(box.height).toBe(64);
  });

  it('les panneaux latéraux gardent leur plafond historique de mesure', () => {
    const priv = create('west', 1120, 600);
    const box = priv.measureBox();
    // >55vw → rabattu à min(22vw, 16rem) = 256 ; hauteur >55vh → min(28vh, 14rem) = 224.
    expect(box.width).toBeCloseTo(256);
    expect(box.height).toBeCloseTo(224);
  });

  it('clampToViewport laisse passer la topbar pleine largeur (bornée au viewport seul)', () => {
    const priv = create('north', 1120, 64);
    priv.width = 1120;
    priv.height = 64;
    priv.originLeft = 9999;
    priv.originTop = 10;
    priv.clampToViewport();
    expect(priv.width).toBe(1120);
    // pad 8 : maxLeft = 1600 − 1120 − 8.
    expect(priv.originLeft).toBe(472);
  });

  it('restoreFreePos ignore une ancienne taille contractée persistée pour la topbar', () => {
    spatialRoot = document.createElement('app-root');
    spatialRoot.classList.add('ty-center-space');
    document.body.appendChild(spatialRoot);
    localStorage.setItem(
      'ty-shell-free:north',
      JSON.stringify({ left: 40, top: 30, width: 256, height: 224 }),
    );

    const priv = create('north', 1120, 64);
    priv.restoreFreePos();

    expect(priv.free).toBe(true);
    expect(priv.width).toBe(1120);
    expect(priv.height).toBe(64);
    expect(priv.originLeft).toBe(40);
    expect(priv.originTop).toBe(30);
  });
});
