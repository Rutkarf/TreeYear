import { Injectable, signal } from '@angular/core';

/**
 * Composition retenue par le tiroir O.V.N.I.
 * Même contrat que le labo (`setSelectedOrganism`, motif, atlas, hybride),
 * sans le moteur science : TreeYear ne garde que la chimère choisie.
 */
@Injectable({ providedIn: 'root' })
export class InstrumentStore {
  readonly status = signal('');

  readonly selectedOrganismId = signal(readKey('fruitfly.organismId', 'drosophila_melanogaster'));
  readonly selectedOrganismLabel = signal(
    readKey('fruitfly.organismLabel', 'Drosophila melanogaster'),
  );
  readonly selectedMotifId = signal(readKey('fruitfly.motifId', 'escape_feed_v1'));
  readonly selectedBrainAtlasId = signal(readKey('fruitfly.brainAtlasId', 'flywire_brain_2024'));
  /** Vrai une fois la chimère entrée : elle devient le PillzBot. */
  readonly pillzCommitted = signal(readKey('fruitfly.pillzChimera', '') === '1');

  setSelectedOrganism(id: string, label?: string): void {
    this.selectedOrganismId.set(id);
    const nice =
      label ||
      (id === 'drosophila_melanogaster' ? 'Drosophila melanogaster' : id.replace(/_/g, ' '));
    this.selectedOrganismLabel.set(nice);
    writeKey('fruitfly.organismId', id);
    writeKey('fruitfly.organismLabel', nice);
    this.status.set(`O.V.N.I. actif · ${nice}`);
  }

  setSelectedMotif(id: string): void {
    this.selectedMotifId.set(id);
    writeKey('fruitfly.motifId', id);
  }

  setSelectedBrainAtlas(id: string): void {
    this.selectedBrainAtlasId.set(id);
    writeKey('fruitfly.brainAtlasId', id);
  }

  setHybridComposition(opts: {
    organismId: string;
    organismLabel?: string;
    motifId: string;
    brainAtlasId: string;
  }): void {
    this.setSelectedOrganism(opts.organismId, opts.organismLabel);
    this.setSelectedMotif(opts.motifId);
    this.setSelectedBrainAtlas(opts.brainAtlasId);
    this.pillzCommitted.set(true);
    writeKey('fruitfly.pillzChimera', '1');
    this.status.set(
      `Composition · ${opts.organismLabel || opts.organismId} × ${opts.motifId} × ${opts.brainAtlasId}`,
    );
  }
}

function readKey(key: string, fallback: string): string {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeKey(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
