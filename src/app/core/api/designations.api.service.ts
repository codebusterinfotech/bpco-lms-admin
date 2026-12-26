// src/app/core/api/designations.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** One designation of the company's own list (SW20). `id` is the company's id. */
export interface DesignationDto {
  id: number;
  name: string;
  g_shortcode: string | null;
  dg_name: string;
  hierarchy: number;
}

/** SW24: the company's list of designations, read only, in the order of the hierarchy number. */
@Injectable({ providedIn: 'root' })
export class DesignationsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/designations`;

  list(): Promise<{ items: DesignationDto[] }> {
    return firstValueFrom(this.http.get<{ items: DesignationDto[] }>(this.base));
  }
}
