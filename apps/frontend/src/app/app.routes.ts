import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'mobile',
    loadComponent: () =>
      import('./features/mobile/mobile.component').then((m) => m.MobileComponent),
  },
  {
    path: 'desktop',
    loadComponent: () =>
      import('./features/desktop/desktop.component').then((m) => m.DesktopComponent),
  },
  {
    path: 'connexion',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'inscription',
    loadComponent: () =>
      import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'taches/ajouter',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'taches/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'taches/:id/modifier',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'treeyear',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'treeyear/skuad',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  {
    path: 'treeyear/arene',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
