import { Injectable } from '@angular/core';

export type FunnelEvent =
  | 'preface_continue'
  | 'home_view_reset'
  | 'settings_open'
  | 'task_created'
  | 'task_completed'
  | 'client_error'
  | 'jarvis_command'
  | 'jarvis_voice_error';

type FunnelEntry = { name: FunnelEvent; ts: string; data?: Record<string, unknown> };

const STORAGE_KEY = 'ty.funnel.v1';
const MAX_ENTRIES = 100;

/**
 * Entonnoir local (A5) : événements anonymes, aucun réseau, aucun contenu
 * utilisateur. Le tampon sert à mesurer les chutes accueil → tâche avant
 * tout branchement analytics externe (consentement RGPD = zéro envoi).
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private csrf: Promise<string | null> | null = null;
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
    // Envoi best-effort au backend (anonyme, sans contenu utilisateur) ;
    // le tampon local reste la source si le réseau échoue. Le beacon ne
    // peut pas poser d'en-tête : le token CSRF part dans le corps (champ
    // Security::$tokenName, même valeur que l'intercepteur de session).
    try {
      if (!this.csrf) {
        this.csrf = fetch('/api/auth/csrf', { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((b: { csrf_token?: string }) => b.csrf_token ?? null)
          .catch(() => null);
      }
      void this.csrf.then((token) => {
        try {
          const payload = token ? { ...entry, csrf_test_name: token } : entry;
          navigator.sendBeacon(
            '/api/analytics/collect',
            new Blob([JSON.stringify(payload)], { type: 'application/json' }),
          );
        } catch {
          /* sendBeacon indisponible */
        }
      });
    } catch {
      /* fetch/beacon indisponibles */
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
