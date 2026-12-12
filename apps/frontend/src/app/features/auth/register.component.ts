import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="auth-page anim-in container">
      <section class="panel auth-card mx-auto" aria-labelledby="register-heading">
        <div class="panel-h">
          <h1 id="register-heading" class="h6 mb-0">Register</h1>
          <span class="code-chip">T01 · RG01</span>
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
