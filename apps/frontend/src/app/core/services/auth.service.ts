import { Injectable, inject, signal, computed } from '@angular/core';
import { tap, catchError, of, map } from 'rxjs';
import { ApiService } from './api.service';
import { ApiOk, User } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  readonly user = signal<User | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly isLoggedIn = computed(() => !!this.user());

  refresh() {
    this.loading.set(true);
    return this.api.get<ApiOk<{ user: User | null }>>('/auth/me').pipe(
      tap((res) => {
        this.user.set(res.user ?? null);
        this.loading.set(false);
        this.error.set(null);
      }),
      // Emit the user itself (null when anonymous) so guards/callers can
      // branch on the session without a truthy {user: null} envelope.
      map((res) => res.user ?? null),
      catchError(() => {
        this.user.set(null);
        this.loading.set(false);
        return of(null);
      }),
    );
  }

  login(email: string, password: string) {
    this.loading.set(true);
    this.error.set(null);
    return this.api.post<ApiOk<{ user: User }>>('/auth/login', { email, password }).pipe(
      tap((res) => {
        this.user.set(res.user);
        this.loading.set(false);
      }),
      catchError((err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Connexion impossible');
        return of(null);
      }),
    );
  }

  register(pseudo: string, email: string, password: string) {
    this.loading.set(true);
    this.error.set(null);
    return this.api.post<ApiOk<{ user: User }>>('/auth/register', { pseudo, email, password }).pipe(
      tap((res) => {
        this.user.set(res.user);
        this.loading.set(false);
      }),
      catchError((err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Inscription impossible');
        return of(null);
      }),
    );
  }

  logout() {
    return this.api.post('/auth/logout').pipe(
      tap(() => this.user.set(null)),
      catchError(() => {
        this.user.set(null);
        return of(null);
      }),
      map(() => true),
    );
  }

  /** RGPD : suppression définitive du compte et de ses données (API en cascade). */
  deleteAccount() {
    return this.api.delete('/auth/me').pipe(
      tap(() => this.user.set(null)),
      catchError(() => {
        this.user.set(null);
        return of(null);
      }),
      map(() => true),
    );
  }

  setBalance(n: number) {
    const u = this.user();
    if (u) this.user.set({ ...u, m4t3r_balance: n });
  }
}
