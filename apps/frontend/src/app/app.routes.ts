import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'TreeYear · Tâches',
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    /* Mobile = copie du desktop : l'ancien affichage mobile dédié est
       abandonné, /mobile ouvre le même dashboard que /desktop. */
    path: 'mobile',
    pathMatch: 'full',
    redirectTo: 'dashboard',
  },
  {
    path: 'desktop',
    loadComponent: () =>
      import('./features/desktop/desktop.component').then((m) => m.DesktopComponent),
  },
  {
    path: 'login',
    title: 'Connexion · TreeYear',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    title: 'Inscription · TreeYear',
    loadComponent: () =>
      import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  { path: 'connexion', redirectTo: 'login' },
  { path: 'inscription', redirectTo: 'register' },
  {
    path: 'tasks/new',
    title: 'Nouvelle tâche · TreeYear',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'tasks/:id/edit',
    title: 'Modifier la tâche · TreeYear',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'tasks/:id',
    title: 'Tâche · TreeYear',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  { path: 'taches/ajouter', pathMatch: 'full', redirectTo: 'tasks/new' },
  {
    path: 'taches/:id/modifier',
    pathMatch: 'full',
    redirectTo: ({ params }) => `/tasks/${params['id']}/edit`,
  },
  {
    path: 'taches/:id',
    pathMatch: 'full',
    redirectTo: ({ params }) => `/tasks/${params['id']}`,
  },
  {
    path: 'treeyear',
    title: 'TreeYear · Année',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'treeyear/skuad',
    title: 'TreeYear · Skuad',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'treeyear/arena',
    title: 'TreeYear · Arène',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  { path: 'treeyear/arene', pathMatch: 'full', redirectTo: 'treeyear/arena' },
  {
    path: 'confidentialite',
    title: 'Confidentialité · TreeYear',
    loadComponent: () =>
      import('./features/legal/privacy.component').then((m) => m.PrivacyComponent),
  },
  {
    path: '**',
    title: 'Page introuvable · TreeYear',
    loadComponent: () =>
      import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
