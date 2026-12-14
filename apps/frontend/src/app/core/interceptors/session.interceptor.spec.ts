import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { isCsrfFailure, resetSessionCsrfForTests, sessionInterceptor } from './session.interceptor';

/** Payload réel renvoyé par CodeIgniter sur refus CSRF (403) — ni champ `error`, ni le mot « csrf ». */
const CI_403_BODY = {
  title: 'CodeIgniter\\Security\\Exceptions\\SecurityException',
  code: 403,
  message: 'The action you requested is not allowed.',
};

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('isCsrfFailure', () => {
  it('reconnaît le payload CI4 réel (l’ancien regex /csrf/ sur err.error?.error ne matchait jamais)', () => {
    const err = new HttpErrorResponse({ status: 403, error: CI_403_BODY, statusText: 'Forbidden' });
    expect(isCsrfFailure(err)).toBe(true);
  });

  it('ignore les 403 applicatifs, les autres statuts et les non-erreurs', () => {
    expect(isCsrfFailure(new HttpErrorResponse({ status: 403, error: { error: 'FORBIDDEN', message: 'pas ton slot' } }))).toBe(false);
    expect(isCsrfFailure(new HttpErrorResponse({ status: 422, error: CI_403_BODY }))).toBe(false);
    expect(isCsrfFailure(new HttpErrorResponse({ status: 0, error: CI_403_BODY }))).toBe(false);
    expect(isCsrfFailure(null)).toBe(false);
    expect(isCsrfFailure('boom')).toBe(false);
  });
});

describe('sessionInterceptor — retry après refus CSRF', () => {
  beforeEach(() => {
    resetSessionCsrfForTests();
  });

  it('refetch le jeton et rejoue la requête une fois, avec le nouveau jeton', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    const http = TestBed.inject(HttpClient);
    const backend = TestBed.inject(HttpTestingController);

    const promise = firstValueFrom(http.post<unknown>('/api/shell/run', { shellId: 'x', input: 'ls' }));

    // Boot : pas de jeton en cache → GET /auth/csrf d'abord.
    const boot = backend.expectOne('/api/auth/csrf');
    boot.flush({ ok: true, csrf_token: 'jeton-1', csrf_header: 'X-CSRF-TOKEN' });
    await settle();

    const first = backend.expectOne('/api/shell/run');
    expect(first.request.headers.get('X-CSRF-TOKEN')).toBe('jeton-1');
    first.flush(CI_403_BODY, { status: 403, statusText: 'Forbidden' });
    await settle();

    // Retry : nouveau fetch CSRF, puis rejeu avec le jeton frais.
    const reboot = backend.expectOne('/api/auth/csrf');
    reboot.flush({ ok: true, csrf_token: 'jeton-2', csrf_header: 'X-CSRF-TOKEN' });
    await settle();

    const retry = backend.expectOne('/api/shell/run');
    expect(retry.request.headers.get('X-CSRF-TOKEN')).toBe('jeton-2');
    retry.flush({ ok: true, lines: ['total 0'] });

    await expect(promise).resolves.toEqual({ ok: true, lines: ['total 0'] });
    backend.verify();
  });
});
