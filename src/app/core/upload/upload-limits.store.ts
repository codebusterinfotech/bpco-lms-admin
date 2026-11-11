// src/app/core/upload/upload-limits.store.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BACKUP_LIMITS, UploadLimitValues, limitsFromApi } from './upload-limits';

/**
 * LF83: the upload limits the API enforces, read once per app load from
 * GET /admin/upload-limits. Screens with an upload call `load()` when they open and
 * read `limits()`; until the answer arrives (or if it fails) the backup numbers apply,
 * and the server still has the final say.
 */
@Injectable({ providedIn: 'root' })
export class UploadLimitsStore {
  private http = inject(HttpClient);
  private readonly current = signal<UploadLimitValues>(BACKUP_LIMITS);
  private loading: Promise<void> | null = null;

  readonly limits = this.current.asReadonly();

  load(): Promise<void> {
    this.loading ??= firstValueFrom(this.http.get<unknown>(`${environment.apiBaseUrl}/admin/upload-limits`))
      .then((body) => this.current.set(limitsFromApi(body)))
      .catch(() => {
        this.loading = null; // keep the backups; the next screen that opens tries again
      });
    return this.loading;
  }
}
