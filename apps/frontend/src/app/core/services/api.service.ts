import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly base = environment.apiUrl;

  get<T>(path: string, options?: object) {
    return this.http.get<T>(`${this.base}${path}`, { withCredentials: true, ...options });
  }

  post<T>(path: string, body?: unknown) {
    return this.http.post<T>(`${this.base}${path}`, body ?? {}, { withCredentials: true });
  }

  put<T>(path: string, body?: unknown) {
    return this.http.put<T>(`${this.base}${path}`, body ?? {}, { withCredentials: true });
  }

  patch<T>(path: string, body?: unknown) {
    return this.http.patch<T>(`${this.base}${path}`, body ?? {}, { withCredentials: true });
  }

  delete<T>(path: string) {
    return this.http.delete<T>(`${this.base}${path}`, { withCredentials: true });
  }
}
