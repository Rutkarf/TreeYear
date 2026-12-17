import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DragTiltDirective } from '../../core/directives/drag-tilt.directive';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DragTiltDirective],
  template: `
    <main class="auth-page anim-in container-fluid" [appDragTilt]="'auth'" tiltYawVar="--drag-yaw" tiltPitchVar="--drag-pitch" tiltDefaultYaw="0" tiltDefaultPitch="0">
      <section class="panel auth-card mx-auto" aria-labelledby="register-heading">
        <div class="panel-h" data-drag-handle title="Drag to move · tilt handle = inclination">
          <h1 id="register-heading" class="h6 mb-0">Register</h1>
          <span class="code-chip">T01 · RG01</span>
        <button type="button" class="ty-tilthandle" data-tilt-handle  aria-label="Drag to tilt this panel · arrow keys adjust · double-click resets" title="Tilt 12° / 3° — drag · arrows · double-click = reset"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg></button>
        </div>
        <div class="panel-b">
          <a class="ty-brand mb-3 d-inline-block" routerLink="/">TreeYear <span>Resurgence</span></a>
          <form (submit)="$event.preventDefault(); submit()">
            <label class="form-label meta" for="register-pseudo">Username</label>
            <input id="register-pseudo" name="pseudo" class="form-control field mb-2" [(ngModel)]="pseudo" required />
            <label class="form-label meta" for="register-email">E-mail</label>
            <input id="register-email" name="email" class="form-control field mb-2" type="email" autocomplete="username" [(ngModel)]="email" required />
            <label class="form-label meta" for="register-password">Password (8+ characters)</label>
            <input id="register-password" name="password" class="form-control field mb-3" type="password" autocomplete="new-password" [(ngModel)]="password" required minlength="8" />
            @if (auth.error()) {
              <p class="meta mb-2" style="color:var(--danger)" role="alert">{{ auth.error() }}</p>
            }
            <button type="submit" class="btn btn-sm btn-gold w-100 mb-2">Create account</button>
          </form>
          <a routerLink="/login" class="meta">Already registered? Sign in</a>
        </div>
      </section>
    </main>
  `,
  styles: [
    `
      .auth-page {
        height: 100%;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        overflow: auto;
      }
      .auth-card {
        width: min(420px, 100%);
      }
    `,
  ],
})
export class RegisterComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  pseudo = '';
  email = '';
  password = '';

  submit() {
    this.auth.register(this.pseudo, this.email, this.password).subscribe((res) => {
      if (res) this.router.navigateByUrl('/dashboard');
    });
  }
}
