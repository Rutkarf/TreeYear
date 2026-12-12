import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found">
      <p class="not-found__code">404</p>
      <h1 class="not-found__title">Cette page n’existe pas</h1>
      <p class="not-found__text">Le lien est peut-être ancien ou la page a déménagé dans la scène.</p>
      <a class="not-found__link" routerLink="/dashboard">Retour au tableau de bord</a>
    </main>
  `,
  styles: [
    `
      :host {
        display: grid;
        place-items: center;
        min-height: 60dvh;
        padding: 2rem 1rem;
      }
      .not-found {
        max-width: 28rem;
        text-align: center;
        color: var(--fog-1, #eef1f4);
      }
      .not-found__code {
        margin: 0;
        font-family: var(--display, 'Orbitron', sans-serif);
        font-size: 3.5rem;
        font-weight: 800;
        color: var(--gold-2, #e3bf55);
      }
      .not-found__title {
        margin: 0.5rem 0;
        font-size: 1.5rem;
      }
      .not-found__text {
        margin: 0 0 1.5rem;
        color: var(--fog-2, #b6bfc8);
        line-height: 1.5;
      }
      .not-found__link {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        padding: 0.65rem 1.25rem;
        border-radius: 999px;
        background: linear-gradient(180deg, var(--gold-2, #e3bf55), var(--gold, #d9b340));
        color: var(--ink-0, #0a1320);
        font-weight: 700;
        text-decoration: none;
      }
    `,
  ],
})
export class NotFoundComponent {}
