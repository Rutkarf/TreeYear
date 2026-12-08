import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { map, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn()) return true;
  return auth.refresh().pipe(
    map((res) => (res ? true : router.createUrlTree(['/connexion']))),
    catchError(() => of(router.createUrlTree(['/connexion']))),
  );
};
