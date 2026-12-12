import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { ApiService } from '../services/api.service';

let csrfToken: string | null = null;
let csrfHeader = 'X-CSRF-TOKEN';

type CsrfPayload = { ok?: boolean; csrf_token?: string; csrf_header?: string };

function rememberCsrf(body: CsrfPayload | null) {
  if (body?.csrf_token) csrfToken = body.csrf_token;
  if (body?.csrf_header) csrfHeader = body.csrf_header;
}

/** Attach CSRF on mutating requests; redirect on 401; retry once on CSRF fail. */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(ApiService);
  const router = inject(Router);
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  const isCsrfEndpoint = req.url.includes('/auth/csrf');

  const send = (token: string | null) => {
    let headers = req.headers;
    if (mutating && token && !isCsrfEndpoint) {
      headers = headers.set(csrfHeader, token);
    }
    return next(req.clone({ headers, withCredentials: true }));
  };

  const boot = mutating && !csrfToken && !isCsrfEndpoint
    ? api.get<CsrfPayload>('/auth/csrf').pipe(
        catchError(() => of(null)),
        switchMap((body) => {
          rememberCsrf(body);
          return send(csrfToken);
        }),
      )
    : send(csrfToken);

  return boot.pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/auth/login') && !req.url.includes('/auth/register')) {
        void router.navigateByUrl('/connexion');
      }
      const csrfFail =
        err.status === 403 &&
        (/csrf/i.test(String(err.error?.error ?? '')) || /csrf/i.test(String(err.error?.message ?? '')));
      if (csrfFail && mutating && !isCsrfEndpoint) {
        return api.get<CsrfPayload>('/auth/csrf').pipe(
          catchError(() => of(null)),
          switchMap((body) => {
            rememberCsrf(body);
            return send(csrfToken);
          }),
        );
      }
      return throwError(() => err);
    }),
  );
};
