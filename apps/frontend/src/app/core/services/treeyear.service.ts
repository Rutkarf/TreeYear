import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap, catchError, of, map } from 'rxjs';
import { ApiService } from './api.service';
import { AudioService } from './audio.service';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';
import { ApiOk, SlotBlock } from '../models/models';

export type LeaderboardScope = 'all_time' | 'day_24h' | 'streak';

@Injectable({ providedIn: 'root' })
export class TreeYearService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly audio = inject(AudioService);
  private readonly auth = inject(AuthService);

  /**
   * Per-user loaders must stay silent while anonymous: firing them anyway
   * only earns a 401 per call in the console (and an interceptor redirect).
   * Public catalogues (bands/themes/leagues/assets/seeds/mirrors/leaderboard)
   * are not gated — the backend serves them without a session.
   */
  private get signedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  readonly slots = signal<SlotBlock[]>([]);
  readonly currentSlot = signal<SlotBlock | null>(null);
  readonly leaderboard = signal<Array<{ scope?: string; score: number; pseudo: string }>>([]);
  readonly leaderboardScope = signal<LeaderboardScope>('all_time');
  readonly streakScore = signal(0);
  readonly dayScore = signal(0);
  readonly yearEarned = signal(0);
  /** 288 slots/day × 365 (pur 5mn, voir day-map-layout). */
  readonly yearTarget = 105120;
  readonly conformite = signal<Record<string, unknown> | null>(null);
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
  readonly error = signal<string | null>(null);
  readonly loadingSlots = signal(false);

  readonly earnedToday = computed(() => this.slots().filter((s) => s.status === 'done').length);
  readonly claimedToday = computed(() => this.slots().filter((s) => s.m4t3r_claimed).length);
  readonly yearProgressPct = computed(() => {
    const earned = this.yearEarned();
    return Math.min(100, Math.round((earned / this.yearTarget) * 1000) / 10);
  });

  loadSlots(date?: string) {
    if (!this.signedIn) return of(null);
    const q = date ? `?date=${date}` : '';
    this.loadingSlots.set(true);
    this.error.set(null);
    return this.api.get<ApiOk<{ slots: SlotBlock[] }>>(`/treeyear/slots${q}`).pipe(
      tap((res) => this.slots.set(res.slots)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Erreur chargement slots');
        return of(null);
      }),
      tap(() => this.loadingSlots.set(false)),
    );
  }

  loadCurrent() {
    if (!this.signedIn) return of(null);
    return this.api.get<ApiOk<{ slot: SlotBlock | null }>>('/treeyear/slots/current').pipe(
      tap((res) => this.currentSlot.set(res.slot)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Erreur slot courant');
        return of(null);
      }),
    );
  }

  loadLeaderboard(scope: LeaderboardScope = 'all_time') {
    this.leaderboardScope.set(scope);
    return this.api
      .get<ApiOk<{ leaderboard: Array<{ scope?: string; score: number; pseudo: string }> }>>(
        `/public/leaderboard?scope=${scope}`,
      )
      .pipe(
        tap((res) => {
          const rows = res.leaderboard || [];
          this.leaderboard.set(rows);
          if (scope === 'streak' && rows[0]) this.streakScore.set(rows[0].score);
          if (scope === 'day_24h' && rows[0]) this.dayScore.set(rows[0].score);
          if (scope === 'all_time' && rows[0]) this.yearEarned.set(rows[0].score);
        }),
        catchError(() => of(null)),
      );
  }

  /** Boot the three championship scopes used by desktop/mobile HUD. */
  loadChampionship() {
    this.loadLeaderboard('all_time').subscribe();
    this.api
      .get<ApiOk<{ leaderboard: Array<{ score: number; pseudo: string }> }>>('/public/leaderboard?scope=day_24h')
      .pipe(
        tap((res) => {
          const me = res.leaderboard?.[0];
          if (me) this.dayScore.set(me.score);
        }),
        catchError(() => of(null)),
      )
      .subscribe();
    this.api
      .get<ApiOk<{ leaderboard: Array<{ score: number; pseudo: string }> }>>('/public/leaderboard?scope=streak')
      .pipe(
        tap((res) => {
          const me = res.leaderboard?.[0];
          if (me) this.streakScore.set(me.score);
        }),
        catchError(() => of(null)),
      )
      .subscribe();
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
    if (!this.signedIn) return of(null);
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
    if (!this.signedIn) return of(null);
    return this.api.get<ApiOk<{ challenges: Array<Record<string, unknown>> }>>('/treeyear/challenges').pipe(
      tap((res) => this.challenges.set(res.challenges || [])),
      catchError(() => of(null)),
    );
  }

  loadMinotorPrefs() {
    if (!this.signedIn) return of(null);
    return this.api.get<ApiOk<{ minotor: Record<string, unknown> }>>('/minotor/prefs').pipe(
      tap((res) => this.minotorPrefs.set(res.minotor || null)),
      catchError(() => of(null)),
    );
  }

  /** Boot bundle used by mobile + desktop drawers */
  loadCatalog() {
    this.loadChampionship();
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

  private refreshSlot(res: { slot: SlotBlock } | null) {
    if (!res?.slot) return;
    this.currentSlot.set(res.slot);
    this.slots.update((list) => {
      const i = list.findIndex((s) => s.id === res.slot.id);
      if (i < 0) return list;
      const next = list.slice();
      next[i] = res.slot;
      return next;
    });
  }

  apply(id: string) {
    this.error.set(null);
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/apply', { slot_id: id }).pipe(
      tap((res) => this.refreshSlot(res)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Apply impossible');
        this.showToast(err?.error?.message || 'Apply impossible');
        return of(null);
      }),
    );
  }

  start(id: string) {
    this.error.set(null);
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/start', { slot_id: id }).pipe(
      tap((res) => this.refreshSlot(res)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Start impossible');
        this.showToast(err?.error?.message || 'Start impossible');
        return of(null);
      }),
    );
  }

  complete(id: string) {
    this.error.set(null);
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/complete', { slot_id: id }).pipe(
      tap((res) => this.refreshSlot(res)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Complete impossible');
        this.showToast(err?.error?.message || 'Complete impossible');
        return of(null);
      }),
    );
  }

  skip(id: string) {
    this.error.set(null);
    return this.api.post<ApiOk<{ slot: SlotBlock }>>('/treeyear/skip', { slot_id: id }).pipe(
      tap((res) => this.refreshSlot(res)),
      catchError((err) => {
        this.error.set(err?.error?.message || 'Skip impossible');
        this.showToast(err?.error?.message || 'Skip impossible');
        return of(null);
      }),
    );
  }

  claim(slotId: string) {
    return this.api
      .post<ApiOk<{ amount: number; balance: number; idempotent?: boolean; message?: string; earned_today?: number }>>(
        '/faucet/claim',
        { slot_id: slotId },
      )
      .pipe(
        tap((res) => {
          this.lastClaimBalance.set(res.balance);
          this.showToast(res.idempotent ? 'Already claimed (idempotent)' : '+1 M4T3R claimed');
          if (!res.idempotent) this.audio.playRedeem();
          const cur = this.currentSlot();
          if (cur && cur.id === slotId) {
            this.currentSlot.set({ ...cur, m4t3r_claimed: 1 });
          }
          if (typeof res.earned_today === 'number') this.dayScore.set(res.earned_today);
          if (typeof res.balance === 'number') this.yearEarned.set(res.balance);
          this.loadSlots().subscribe();
          this.loadChampionship();
        }),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Claim failed');
          return of(null);
        }),
      );
  }

  /**
   * Ramassage en jeu (carreau 5mn traversé par l'O.V.N.I.) : le backend
   * passe le slot en done puis claim +1 dans une transaction (game-pickup).
   * Patch local du slot — pas de reload complet, contrairement à claim().
   */
  gamePickup(slotId: string) {
    return this.api
      .post<
        ApiOk<{
          amount: number;
          balance: number;
          idempotent?: boolean;
          earned_today?: number;
          slot?: SlotBlock;
        }>
      >('/treeyear/game-pickup', { slot_id: slotId })
      .pipe(
        tap((res) => {
          this.lastClaimBalance.set(res.balance);
          this.showToast(res.idempotent ? 'Already claimed (idempotent)' : '+1 M4T3R claimed');
          if (!res.idempotent) this.audio.playRedeem();
          if (typeof res.earned_today === 'number') this.dayScore.set(res.earned_today);
          if (typeof res.balance === 'number') {
            this.yearEarned.set(res.balance);
            if (this.auth.user()) this.auth.setBalance(res.balance);
          }
          this.slots.update((list) =>
            list.map((s) =>
              s.id === slotId ? { ...s, status: 'done', m4t3r_claimed: 1 } : s,
            ),
          );
          const cur = this.currentSlot();
          if (cur?.id === slotId) {
            this.currentSlot.set({ ...cur, status: 'done', m4t3r_claimed: 1 });
          }
        }),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Claim failed');
          return of(null);
        }),
      );
  }

  challenge(wager: number, opponent = 'Rutkarf', metric = 'slots_done') {
    return this.api
      .post<ApiOk<{ challenge: Record<string, unknown>; balance?: number }>>('/treeyear/challenge', {
        wager_m4t3r: wager,
        opponent_pseudo: opponent,
        metric,
        duration_h: 24,
      })
      .pipe(
        tap((res) => {
          this.loadChallenges().subscribe();
          if (typeof res.balance === 'number') this.yearEarned.set(res.balance);
          this.showToast('Challenge OPEN — escrow debited');
        }),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Challenge impossible');
          return of(null);
        }),
      );
  }

  acceptChallenge(id: number) {
    return this.api.post<ApiOk<{ challenge: Record<string, unknown>; balance?: number }>>(`/treeyear/challenges/${id}/accept`).pipe(
      tap((res) => {
        this.loadChallenges().subscribe();
        this.showToast('Challenge ACTIVE');
        return res;
      }),
      catchError((err) => {
        this.showToast(err?.error?.message || 'Accept impossible');
        return of(null);
      }),
    );
  }

  resolveChallenge(id: number) {
    return this.api.post<ApiOk<{ challenge: Record<string, unknown>; winner_id?: number | null }>>(`/treeyear/challenges/${id}/resolve`).pipe(
      tap(() => {
        this.loadChallenges().subscribe();
        this.loadChampionship();
        this.showToast('Challenge resolved');
      }),
      catchError((err) => {
        this.showToast(err?.error?.message || 'Resolve impossible');
        return of(null);
      }),
    );
  }

  loadConformite(date?: string) {
    if (!this.signedIn) return of(null);
    const q = date ? `?date=${date}` : '';
    return this.api.get<ApiOk<Record<string, unknown>>>(`/treeyear/conformite${q}`).pipe(
      tap((res) => this.conformite.set(res)),
      catchError(() => of(null)),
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
    const path = `${environment.apiUrl}/export/weekly.${format}`;
    const download = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `treeyear-weekly.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast(`Export ${format.toUpperCase()} downloaded`);
    };

    if (format === 'csv') {
      return this.http.get(path, { withCredentials: true, responseType: 'text' }).pipe(
        map((body) => {
          download(new Blob([body], { type: 'text/csv;charset=utf-8' }));
          return body;
        }),
        catchError((err) => {
          this.showToast(err?.error?.message || 'Export impossible');
          return of(null);
        }),
      );
    }

    return this.http.get(path, { withCredentials: true, responseType: 'json' }).pipe(
      map((body) => {
        download(new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }));
        return body;
      }),
      catchError((err) => {
        this.showToast(err?.error?.message || 'Export impossible');
        return of(null);
      }),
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

  /** Map current slot onto the 11 stair landings (home ≈ mid). */
  stairIndexForCurrent(stepCount = 11): number {
    const slot = this.currentSlot();
    if (!slot) return Math.floor(stepCount / 2);
    const home = Math.floor(stepCount / 2);
    const idx = Math.min(11, Math.max(0, slot.block_index));
    // fold hour block (0..11) into stair neighborhood around home
    return Math.min(stepCount - 1, Math.max(0, home + (idx - 5)));
  }
}
