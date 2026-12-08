import { Injectable, inject, signal } from '@angular/core';
import { tap, catchError, of } from 'rxjs';
import { ApiService } from './api.service';
import { ApiOk, SlotBlock } from '../models/models';

@Injectable({ providedIn: 'root' })
export class TreeYearService {
  private readonly api = inject(ApiService);
  readonly slots = signal<SlotBlock[]>([]);
  readonly currentSlot = signal<SlotBlock | null>(null);
  readonly leaderboard = signal<Array<{ scope?: string; score: number; pseudo: string }>>([]);
  readonly bands = signal<Array<{ code: string; label: string; hours?: string }>>([]);
  readonly themes = signal<Array<{ code: string; label: string }>>([]);
  readonly skuads = signal<Array<Record<string, unknown>>>([]);
  readonly leagues = signal<Array<Record<string, unknown>>>([]);
  readonly assets3d = signal<Array<Record<string, unknown>>>([]);
  readonly seeds = signal<Array<Record<string, unknown>>>([]);
  readonly mirrors = signal<Array<Record<string, unknown>>>([]);
  readonly challenges = signal<Array<Record<string, unknown>>>([]);
  readonly minotorPrefs = signal<Record<string, unknown> | null>(null);
  readonly toast = signal<string | null>(null);
  readonly lastClaimBalance = signal<number | null>(null);

  loadSlots(date?: string) {
    const q = date ? `?date=${date}` : '';
    return this.api.get<ApiOk<{ slots: SlotBlock[] }>>(`/treeyear/slots${q}`).pipe(
      tap((res) => this.slots.set(res.slots)),
      catchError(() => of(null)),
    );
  }

  loadCurrent() {
    return this.api.get<ApiOk<{ slot: SlotBlock | null }>>('/treeyear/slots/current').pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError(() => of(null)),
    );
  }

  loadLeaderboard() {
    return this.api
      .get<ApiOk<{ leaderboard: Array<{ scope?: string; score: number; pseudo: string }> }>>(
        '/public/leaderboard?scope=all_time',
      )
      .pipe(
        tap((res) => this.leaderboard.set(res.leaderboard || [])),
        catchError(() => of(null)),
      );
  }

  loadBands() {
    return this.api.get<ApiOk<{ bands: Array<{ code: string; label: string; hours?: string }> }>>('/treeyear/bands').pipe(
      tap((res) => this.bands.set(res.bands || [])),
      catchError(() => of(null)),
    );
  }

  loadThemes() {
    return this.api.get<ApiOk<{ themes: Array<{ code: string; label: string }> }>>('/treeyear/themes').pipe(
      tap((res) => this.themes.set(res.themes || [])),
      catchError(() => of(null)),
    );
  }

  loadSkuads() {
    return this.api.get<ApiOk<{ skuads: Array<Record<string, unknown>> }>>('/treeyear/skuad').pipe(
      tap((res) => this.skuads.set(res.skuads || [])),
      catchError(() => of(null)),
    );
  }

  loadLeagues() {
    return this.api.get<ApiOk<{ leagues: Array<Record<string, unknown>> }>>('/treeyear/leagues').pipe(
      tap((res) => this.leagues.set(res.leagues || [])),
      catchError(() => of(null)),
    );
  }

  loadAssets() {
    return this.api.get<ApiOk<{ assets: Array<Record<string, unknown>> }>>('/assets/3d').pipe(
      tap((res) => this.assets3d.set(res.assets || [])),
      catchError(() => of(null)),
    );
  }

  loadSeeds() {
    return this.api.get<ApiOk<{ seeds: Array<Record<string, unknown>> }>>('/public/seeds').pipe(
      tap((res) => this.seeds.set(res.seeds || [])),
      catchError(() => of(null)),
    );
  }

  loadMirrors() {
    return this.api.get<ApiOk<{ mirrors: Array<Record<string, unknown>> }>>('/public/mirrors').pipe(
      tap((res) => this.mirrors.set(res.mirrors || [])),
      catchError(() => of(null)),
    );
  }

  loadChallenges() {
    return this.api.get<ApiOk<{ challenges: Array<Record<string, unknown>> }>>('/treeyear/challenges').pipe(
      tap((res) => this.challenges.set(res.challenges || [])),
      catchError(() => of(null)),
    );
  }

  loadMinotorPrefs() {
    return this.api.get<ApiOk<{ minotor: Record<string, unknown> }>>('/minotor/prefs').pipe(
      tap((res) => this.minotorPrefs.set(res.minotor || null)),
      catchError(() => of(null)),
    );
  }

  /** Boot bundle used by mobile + desktop drawers */
  loadCatalog() {
    this.loadLeaderboard().subscribe();
    this.loadBands().subscribe();
    this.loadThemes().subscribe();
    this.loadSeeds().subscribe();
    this.loadMirrors().subscribe();
    this.loadAssets().subscribe();
    this.loadLeagues().subscribe();
    this.loadSkuads().subscribe();
    this.loadChallenges().subscribe();
    this.loadMinotorPrefs().subscribe();
  }

  apply(id: string) {
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/apply', { slot_id: id }).pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError(() => of(null)),
    );
  }

  start(id: string) {
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/start', { slot_id: id }).pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError(() => of(null)),
    );
  }

  complete(id: string) {
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/complete', { slot_id: id }).pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError(() => of(null)),
    );
  }

  skip(id: string) {
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/skip', { slot_id: id }).pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError(() => of(null)),
    );
  }

  claim(slotId: string) {
    return this.api
      .post<ApiOk<{ amount: number; balance: number; idempotent?: boolean; message?: string }>>('/faucet/claim', {
        slot_id: slotId,
      })
      .pipe(
        tap((res) => {
          this.lastClaimBalance.set(res.balance);
          this.showToast(res.idempotent ? 'Déjà claimé (idempotent)' : '+1 M4T3R claimed');
          const cur = this.currentSlot();
          if (cur && cur.id === slotId) {
            this.currentSlot.set({ ...cur, m4t3r_claimed: 1 });
          }
          this.loadSlots().subscribe();
        }),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Claim impossible');
          return of(null);
        }),
      );
  }

  challenge(wager: number, opponent = 'Rutkarf', metric = 'slots_done') {
    return this.api
      .post('/treeyear/challenge', {
        wager_m4t3r: wager,
        opponent_pseudo: opponent,
        metric,
        duration_h: 24,
      })
      .pipe(
        tap(() => this.loadChallenges().subscribe()),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Challenge impossible');
          return of(null);
        }),
      );
  }

  joinGuild() {
    return this.api.post('/treeyear/guild/join').pipe(
      tap(() => this.showToast('HolloR4V3nation ✓')),
      catchError(() => of(null)),
    );
  }

  createSkuad(name: string) {
    return this.api.post<ApiOk<{ skuad: Record<string, unknown> }>>('/treeyear/skuad', { name }).pipe(
      tap(() => this.loadSkuads().subscribe()),
      catchError((err) => {
        this.showToast(err?.error?.message || 'Skuad impossible');
        return of(null);
      }),
    );
  }

  joinLeague(id: number) {
    return this.api.post(`/treeyear/leagues/${id}/join`).pipe(
      tap(() => {
        this.showToast('League joined');
        this.loadLeagues().subscribe();
      }),
      catchError(() => of(null)),
    );
  }

  exportWeekly(format: 'json' | 'csv' = 'json') {
    return this.api.get(`/export/weekly.${format}`).pipe(
      tap(() => this.showToast(`Export ${format.toUpperCase()}`)),
      catchError(() => of(null)),
    );
  }

  showToast(msg: string) {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(null), 1600);
  }

  claimableSlot(): SlotBlock | null {
    const cur = this.currentSlot();
    if (cur && cur.status === 'done' && !cur.m4t3r_claimed) return cur;
    return this.slots().find((s) => s.status === 'done' && !s.m4t3r_claimed) ?? null;
  }

  peekSlots(n = 6): SlotBlock[] {
    return this.slots().slice(0, n);
  }
}
