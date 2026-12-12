import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { DragTiltDirective } from '../core/directives/drag-tilt.directive';
import type { StagePhase } from '../core/services/stage-entry';
import { TODO_PROFILES, TodoPlan, ProfileId } from './todolist-pricing';

const PLAN_KEY = 'ty.preface.plan';

/**
 * Préface « ToDoList » (patron Niha0 : accès + offres) — première destination
 * après le jeton d’appel @R4V3army, avant le choix O.V.N.I.
 */
@Component({
  selector: 'app-todolist-preface',
  imports: [FormsModule, DragTiltDirective],
  templateUrl: './todolist-preface.html',
  styleUrl: './todolist-preface.css',
})
export class TodolistPreface {
  readonly show = input(false);
  readonly phase = input<StagePhase>('settled');
  readonly cover = input(false);
  /** Plan à droite du jeton, dans la scène d’appel — pas une modale. */
  readonly beside = input(false);
  readonly proceed = output<void>();
  /** Accès direct aux tâches sans passer par le laboratoire O.V.N.I. (A1). */
  readonly skipLab = output<void>();

  readonly auth = inject(AuthService);

  readonly profiles = TODO_PROFILES;
  readonly mode = signal<'login' | 'register'>('login');
  readonly profileId = signal<ProfileId>('personnel');
  readonly planCode = signal(this.readStoredPlan() ?? 'ESSENTIEL');
  readonly showPwd = signal(false);

  readonly profile = computed(() => this.profiles.find((p) => p.id === this.profileId()) ?? this.profiles[0]);

  email = '';
  password = '';
  pseudo = '';

  constructor() {
    this.auth.refresh().subscribe();
  }

  selectProfile(id: string): void {
    const next = this.profiles.find((p) => p.id === id);
    if (!next) return;
    this.profileId.set(next.id);
    this.planCode.set((next.plans.find((p) => p.featured) ?? next.plans[0]).code);
  }

  selectPlan(code: string): void {
    this.planCode.set(code);
    try {
      window.localStorage.setItem(PLAN_KEY, code);
    } catch {
      /* stockage indisponible */
    }
  }

  /** Axe PhD 90 : compte demo explicite, plus d'identifiants en clair dans l'UI. */
  fillDemoAccount(): void {
    this.email = 'demo@resurgences.local';
    this.password = 'DemoResurgences2027!';
    this.mode.set('login');
  }

  setMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.auth.error.set(null);
  }

  submit(): void {
    if (this.mode() === 'login') {
      this.auth.login(this.email, this.password).subscribe((res) => {
        if (res) this.proceed.emit();
      });
      return;
    }
    this.auth.register(this.pseudo, this.email, this.password).subscribe((res) => {
      if (res) this.proceed.emit();
    });
  }

  choosePlan(plan: TodoPlan): void {
    this.selectPlan(plan.code);
    if (this.auth.isLoggedIn()) {
      this.proceed.emit();
      return;
    }
    this.setMode('register');
    queueMicrotask(() => document.getElementById('preface-email')?.focus());
  }

  private readStoredPlan(): string | null {
    try {
      return window.localStorage.getItem(PLAN_KEY);
    } catch {
      return null;
    }
  }
}
