import { HttpErrorResponse, HttpEventType, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, from, of, switchMap, tap, throwError } from 'rxjs';
import { ApiService } from '../services/api.service';

let csrfToken: string | null = null;
let csrfHeader = 'X-CSRF-TOKEN';
let csrfInFlight: Promise<string | null> | null = null;

type CsrfPayload = { ok?: boolean; csrf_token?: string; csrf_header?: string };

function rememberCsrf(body: CsrfPayload | null) {
  if (body?.csrf_token) csrfToken = body.csrf_token;
  if (body?.csrf_header) csrfHeader = body.csrf_header;
}

/** Test uniquement : réinitialise le cache module (les specs sont isolées). */
export function resetSessionCsrfForTests() {
  csrfToken = null;
  csrfHeader = 'X-CSRF-TOKEN';
  csrfInFlight = null;
}

/**
 * Vrai si l'erreur est le refus CSRF de CodeIgniter.
 *
 * Le payload réel de CI4 (SecurityException, 403) est
 * `{ title: 'CodeIgniter\\Security\\Exceptions\\SecurityException',
 *    message: 'The action you requested is not allowed.' }` —
 * il ne contient ni `error` ni le mot « csrf ». L'ancienne détection
 * (`err.error?.error` / `message` ~ /csrf/) ne matchait donc JAMAIS et le
 * retry-on-403 était du code mort : chaque token brûlé (serveur en
 * `security.regenerate = true`) tuait définitivement tous les POST.
 */
export function isCsrfFailure(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as HttpErrorResponse;
  if (e.status !== 403) return false;
  let body = '';
  if (typeof e.error === 'string') {
    body = e.error;
  } else if (e.error) {
    try {
      body = JSON.stringify(e.error);
    } catch {
      body = String(e.error);
    }
  }
  const haystack = `${e.message ?? ''} ${body}`;
  return /securityexception|csrf|action you requested is not allowed/i.test(haystack);
}

/**
 * GET /auth/csrf dédupliqué : les requêtes mutantes parallèles partagent
 * le même vol (sinon, réponses concurrentes = cookies qui se marchent
 * dessus côté jarre du navigateur).
 */
function fetchCsrf(api: ApiService): Promise<string | null> {
  if (csrfInFlight) return csrfInFlight;
  const p: Promise<string | null> = firstValueFrom(
    api.get<CsrfPayload>('/auth/csrf').pipe(
      catchError(() => of(null)),
      tap((body) => rememberCsrf(body)),
    ),
  )
    .then((body) => body?.csrf_token ?? csrfToken)
    .catch(() => null)
    .then((v) => {
      if (csrfInFlight === p) csrfInFlight = null;
      return v;
    });
  csrfInFlight = p;
  return p;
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
    return next(req.clone({ headers, withCredentials: true })).pipe(
      // Toute réponse /auth/csrf qui passe (autres services) rafraîchit le
      // cache au lieu de laisser un token stale jusqu'au prochain 403.
      tap((ev) => {
        if (ev.type === HttpEventType.Response && ev.url?.includes('/auth/csrf')) {
          rememberCsrf(ev.body as CsrfPayload | null);
        }
      }),
    );
  };

  const boot = mutating && !csrfToken && !isCsrfEndpoint
    ? from(fetchCsrf(api)).pipe(switchMap((token) => send(token)))
    : send(csrfToken);

  return boot.pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/auth/login') && !req.url.includes('/auth/register')) {
        void router.navigateByUrl('/login');
      }
      if (isCsrfFailure(err) && mutating && !isCsrfEndpoint) {
        // Token refusé (tourné côté serveur, cookie expiré…) : on jette le
        // cache, on refetch, et on rejoue UNE fois — l'erreur du retry
        // remonte telle quelle (catchError ne se réarme pas lui-même).
        csrfToken = null;
        return from(fetchCsrf(api)).pipe(switchMap((token) => send(token)));
      }
      return throwError(() => err);
    }),
  );
};
