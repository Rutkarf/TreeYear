import { Injectable } from '@angular/core';

export type FunnelEvent =
  | 'gate_refused'
  | 'gate_passed'
  | 'preface_continue'
  | 'lab_skipped_to_tasks'
  | 'task_created'
  | 'task_completed';

type FunnelEntry = { name: FunnelEvent; ts: string; data?: Record<string, unknown> };

const STORAGE_KEY = 'ty.funnel.v1';
const MAX_ENTRIES = 100;

/**
 * Entonnoir local (A5) : événements anonymes, aucun réseau, aucun contenu
 * utilisateur. Le tampon sert à mesurer les chutes gate → tâche avant
 * tout branchement analytics externe (consentement RGPD = zéro envoi).
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  track(name: FunnelEvent, data?: Record<string, unknown>): void {
    const entry: FunnelEntry = { name, ts: new Date().toISOString(), ...(data ? { data } : {}) };
    try {
      const win = window as unknown as { __tyFunnel?: FunnelEntry[] };
      win.__tyFunnel = [...(win.__tyFunnel ?? []), entry].slice(-MAX_ENTRIES);
    } catch {
      /* ignore */
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const list: FunnelEntry[] = raw ? (JSON.parse(raw) as FunnelEntry[]) : [];
      list.push(entry);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-MAX_ENTRIES)));
    } catch {
      /* stockage indisponible : l'événement reste sur window.__tyFunnel */
    }
  }

  /** Lecture pour la recette/support (console, tests). */
  entries(): FunnelEntry[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as FunnelEntry[]) : [];
    } catch {
      return [];
    }
  }
}
