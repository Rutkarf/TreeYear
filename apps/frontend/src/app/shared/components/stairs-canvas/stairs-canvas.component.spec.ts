import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import * as THREE from 'three';
import { SLOTS_PER_DAY, slotInfo, slotReliefHeightM, slotToWorld } from '../../day-map-layout';
import { R4v3TokenField, TY_GROUND_Y } from './r4v3-token-field';
import { StairsCanvasComponent } from './stairs-canvas.component';

/**
 * Accès aux champs privés du composant pour ce test : on ne monte pas la
 * scène WebGL (getContext webgl indisponible en jsdom), on arme juste
 * `mino` + le champ de jetons, puis on exerce resetHomeView/harvestTokens.
 */
interface StairsPrivates {
  mino?: THREE.Group;
  r4v3Tokens: R4v3TokenField;
  dayTiles?: THREE.InstancedMesh;
  focusTarget: THREE.Vector3;
  collectX: number;
  collectZ: number;
  dayOvniSlot: number;
  moveTarget: THREE.Vector3 | null;
  harvestTokens(): void;
  refreshOvniTileColors(force?: boolean): void;
  makeDayLabelsTexture(): THREE.Texture;
  groundYAt(x: number, z: number): number;
  occupyTile(slot: number): void;
  updateDayTileHeights(timeSeconds: number): void;
}

function expectTileColor(tiles: THREE.InstancedMesh, slot: number, hex: number): void {
  const actual = new THREE.Color();
  tiles.getColorAt(slot, actual);
  const expected = new THREE.Color(hex);
  expect(actual.r).toBeCloseTo(expected.r);
  expect(actual.g).toBeCloseTo(expected.g);
  expect(actual.b).toBeCloseTo(expected.b);
}

function pri(component: StairsCanvasComponent): StairsPrivates {
  return component as unknown as StairsPrivates;
}

describe('StairsCanvas — Reset Spatial sur le bloc 0', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StairsCanvasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  function create(): StairsCanvasComponent {
    const fixture = TestBed.createComponent(StairsCanvasComponent);
    return fixture.componentInstance;
  }

  it('resetHomeView() repose l’OVNI au centre du bloc 0 (00:00) et cadre dessus', () => {
    const component = create();
    const priv = pri(component);
    const mino = new THREE.Group();
    mino.position.set(9, 3, 9);
    priv.mino = mino;

    component.resetHomeView();

    const bloc0 = slotToWorld(0);
    expect(bloc0.x).toBeCloseTo(-12);
    expect(bloc0.z).toBeCloseTo(-13.6);
    expect(mino.position.x).toBeCloseTo(bloc0.x);
    expect(mino.position.z).toBeCloseTo(bloc0.z);
    // Slot 0 au temps de vague courant (t = 0 dans le test : +16 cm = souffle grand carré à mi-course, petit carreau au creux).
    expect(mino.position.y).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(0, 0) + 0.58);
    expect(priv.focusTarget.x).toBeCloseTo(bloc0.x);
    expect(priv.focusTarget.z).toBeCloseTo(bloc0.z);
    expect(component.hint()).toContain('bloc 0 (00:00');
  });

  it('un déplacement lent cumulé qui traverse un bloc futur ramasse sa pièce', () => {
    const component = create();
    const priv = pri(component);
    const scene = new THREE.Scene();
    priv.r4v3Tokens.attach(scene, TY_GROUND_Y, { motion: false, nowSlot: 10 });

    const slot = 200;
    const { x, z } = slotToWorld(slot);
    const mino = new THREE.Group();
    mino.position.set(x - 0.6, TY_GROUND_Y + 0.58, z);
    priv.mino = mino;
    priv.collectX = Number.NaN;
    priv.collectZ = Number.NaN;

    priv.harvestTokens(); // pose la base de collecte
    mino.position.x += 0.01; // micro-pas : cumulé, pas perdu
    priv.harvestTokens();
    mino.position.x += 0.7; // traverse le centre du bloc 200 (futur)
    priv.harvestTokens();

    expect(component.hint()).toContain('+1 M4T3R');
    // Déjà ramassée : un second passage sur le même bloc ne re-crédite rien.
    expect(priv.r4v3Tokens.collectAlongSlots(x - 0.5, z, x + 0.5, z)).toEqual([]);
    priv.r4v3Tokens.dispose();
  });

  it('colore OR la case de l’OVNI, baltique la suivante, granit la précédente', () => {
    const component = create();
    const priv = pri(component);
    const mino = new THREE.Group();
    mino.position.set(9, 3, 9);
    priv.mino = mino;
    const tiles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.07, 1),
      new THREE.MeshBasicMaterial(),
      SLOTS_PER_DAY,
    );
    priv.dayTiles = tiles;

    // Reset Spatial : OVNI sur le bloc 0 → OR, slot 1 baltique, slot 287 granit.
    component.resetHomeView();
    expectTileColor(tiles, 0, 0xd9b340);
    expectTileColor(tiles, 1, 0x1a598c);
    expectTileColor(tiles, 287, 0x5c6670);

    // Déplacement sur le slot 200 : le trio suit l'OVNI.
    const centre = slotToWorld(200);
    mino.position.set(centre.x, TY_GROUND_Y + 0.58, centre.z);
    priv.refreshOvniTileColors();
    expectTileColor(tiles, 200, 0xd9b340);
    expectTileColor(tiles, 201, 0x1a598c);
    expectTileColor(tiles, 199, 0x5c6670);
  });

  it('relief mosaïque : 288 sommets uniques (+1 cm/slot + deux vagues), base commune', () => {
    const component = create();
    const priv = pri(component);
    const mino = new THREE.Group();
    mino.position.set(9, 3, 9);
    priv.mino = mino;
    const tiles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial(),
      SLOTS_PER_DAY,
    );
    priv.dayTiles = tiles;
    component.resetHomeView(); // repaint les slabs

    const m = new THREE.Matrix4();
    const decompose = (slot: number) => {
      tiles.getMatrixAt(slot, m);
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      m.decompose(pos, quat, scale);
      return { top: pos.y + scale.y / 2, base: pos.y - scale.y / 2 };
    };
    // À t = 0 (resetHomeView/repaint) : sommets animés par les deux vagues, base commune.
    expect(decompose(0).top).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(0, 0));
    expect(decompose(287).top).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(287, 0));
    expect(decompose(287).base).toBeCloseTo(TY_GROUND_Y - 0.07);
    expect(decompose(0).base).toBeCloseTo(TY_GROUND_Y - 0.07);
    expect(decompose(1).top - decompose(0).top).toBeCloseTo(
      slotReliefHeightM(1, 0) - slotReliefHeightM(0, 0),
    );
    expect(decompose(12).top - decompose(0).top).toBeCloseTo(
      slotReliefHeightM(12, 0) - slotReliefHeightM(0, 0),
    );
    // Le sol physique du bot suit le sommet animé du carreau (coin SE / NW).
    const se = slotToWorld(287);
    expect(priv.groundYAt(se.x, se.z)).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(287, 0));
    const nw = slotToWorld(0);
    expect(priv.groundYAt(nw.x, nw.z)).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(0, 0));
    // Les vagues passent (t = 1,75 s) : sommets et sol suivent,
    // toujours tous différents aux temps échantillonnés.
    priv.updateDayTileHeights(1.75);
    expect(decompose(0).top).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(0, 1.75));
    expect(decompose(287).top).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(287, 1.75));
    expect(priv.groundYAt(nw.x, nw.z)).toBeCloseTo(TY_GROUND_Y + slotReliefHeightM(0, 1.75));
    const tops = Array.from({ length: SLOTS_PER_DAY }, (_, s) => decompose(s).top);
    expect(new Set(tops).size).toBe(SLOTS_PER_DAY);
  });

  it('effet/logique des marches transférés aux carreaux : occupyTile + focusNext', () => {
    const component = create();
    const priv = pri(component);
    const mino = new THREE.Group();
    priv.mino = mino;

    // Occupation du carreau 12 (01:00, premier carreau du 2e carré d'1 h) :
    // hint du palier-carreau, relief +12 cm, historique du bloc (step 13).
    priv.occupyTile(12);
    expect(component.hint()).toContain('Carreau 13/288');
    expect(component.hint()).toContain('1h bloc 1/12');
    expect(component.hint()).toContain('relief +12 cm');
    expect(component.history()?.step).toBe(13);

    // PageUp/slide suivant : focusNext marche vers le centre du slot +1.
    priv.dayOvniSlot = 5;
    component.focusNext(1);
    const w6 = slotToWorld(6);
    expect(priv.moveTarget?.x).toBeCloseTo(w6.x);
    expect(priv.moveTarget?.z).toBeCloseTo(w6.z);
  });

  it('écrit l’heure HH:MM au centre de chaque carreau (288 labels)', () => {
    const component = create();
    const priv = pri(component);
    const drawn: { text: string; x: number; y: number }[] = [];
    const fakeCtx = {
      clearRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      strokeRect: () => {},
      strokeText: () => {},
      fillText: (text: string, x: number, y: number) => drawn.push({ text, x, y }),
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 0,
      font: '',
      textAlign: '',
      textBaseline: '',
    };
    const spy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(() => fakeCtx as never);
    try {
      priv.makeDayLabelsTexture();
    } finally {
      spy.mockRestore();
    }

    expect(drawn).toHaveLength(SLOTS_PER_DAY);
    // px = 128 par carreau : centre du bloc 0 (col 0, row 0).
    expect(drawn[0]).toEqual({ text: '00:00', x: 64, y: 64 });
    // Dernier slot (23:55) : col 15, row 17.
    const last = slotInfo(SLOTS_PER_DAY - 1);
    expect(drawn[SLOTS_PER_DAY - 1]).toEqual({
      text: last.start,
      x: (last.col + 0.5) * 128,
      y: (last.row + 0.5) * 128,
    });
    expect(drawn.map((d) => d.text)).toContain('12:05');
  });
});
