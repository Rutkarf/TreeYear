import * as THREE from 'three';
import { MAP_COLS, MAP_ROWS, slotIndexFromCell, slotReliefHeightM, slotToWorld } from '../../day-map-layout';
import { R4v3TokenField, TY_GROUND_Y } from './r4v3-token-field';

/** Segment (1 m) qui traverse le centre du slot donné. */
function segmentAcross(slot: number): [number, number, number, number] {
  const { x, z } = slotToWorld(slot);
  return [x - 0.5, z, x + 0.5, z];
}

function makeField(nowSlot = 10): R4v3TokenField {
  const field = new R4v3TokenField();
  field.attach(new THREE.Scene(), TY_GROUND_Y, { motion: false, nowSlot });
  return field;
}

describe('R4v3TokenField — ramassage M4T3R sur bloc traversé', () => {
  it('ramasse la pièce d’un slot futur traversé par l’OVNI', () => {
    const field = makeField(10);
    expect(field.collectAlongSlots(...segmentAcross(200))).toEqual([200]);
    field.dispose();
  });

  it('ramasse la pièce du bloc 0 (00:00) et des slots passés', () => {
    const field = makeField(10);
    expect(field.collectAlongSlots(...segmentAcross(0))).toEqual([0]);
    expect(field.collectAlongSlots(...segmentAcross(5))).toEqual([5]);
    field.dispose();
  });

  it('ne ramasse pas deux fois la même pièce ni un pas < 0,02 m', () => {
    const field = makeField(10);
    const seg = segmentAcross(42);
    expect(field.collectAlongSlots(...seg)).toEqual([42]);
    expect(field.collectAlongSlots(...seg)).toEqual([]);
    const { x, z } = slotToWorld(43);
    expect(field.collectAlongSlots(x, z, x + 0.01, z)).toEqual([]);
    field.dispose();
  });

  it('chaque pièce repose sur son carreau en relief animé (vague, tous différents)', () => {
    const field = makeField(10);
    const mesh = field.root.children[0] as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    const yOf = (slot: number) => {
      mesh.getMatrixAt(slot, m);
      return m.elements[13];
    };
    const se = slotIndexFromCell(MAP_COLS - 1, MAP_ROWS - 1)!;
    // À t = 0 (attach) : écart SE−NW = relief animé des deux slots.
    expect(yOf(se) - yOf(0)).toBeCloseTo(slotReliefHeightM(se, 0) - slotReliefHeightM(0, 0));
    // La respiration passe : en mode lite (motion off) tick suit les carreaux —
    // le slot 0 monte d'environ +18,2 cm entre t=0 et t=1,75 s (la vague petit
    // carreau sort de son creux pendant que le souffle grand carré inspire).
    const y0Before = yOf(0);
    field.tick(0, 1.75);
    expect(yOf(0) - y0Before).toBeCloseTo(
      slotReliefHeightM(0, 1.75) - slotReliefHeightM(0, 0),
    );
    expect(yOf(0) - y0Before).toBeCloseTo(0.182);
    field.dispose();
  });

  it('un bloc masqué (sous les escaliers) ou claimé n’est pas accessible', () => {
    const field = makeField(10);
    field.setMaskedSlots(new Set([200]));
    field.setClaimed(new Set([201]));
    expect(field.collectAlongSlots(...segmentAcross(200))).toEqual([]);
    expect(field.collectAlongSlots(...segmentAcross(201))).toEqual([]);
    expect(field.collectAlongSlots(...segmentAcross(202))).toEqual([202]);
    field.dispose();
  });
});
