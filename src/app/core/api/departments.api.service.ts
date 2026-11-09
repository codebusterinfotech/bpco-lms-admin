// src/app/core/api/departments.api.service.ts
import { SKIP_ERROR_TOAST } from './error.interceptor';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DepartmentDto } from './org.types';

export interface CreateDepartmentPayload {
  name: string;
  shortCode?: string;
  description?: string;
  departmentHeadId?: string;
}
export type UpdateDepartmentPayload = Partial<{
  name: string;
  shortCode: string | null;
  description: string | null;
  departmentHeadId: string | null;
}>;

/** Module 2 department endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class DepartmentsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/departments`;

  list(q?: string, sort?: string): Promise<{ items: DepartmentDto[] }> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (sort) params = params.set('sort', sort);
    return firstValueFrom(
      this.http.get<{ items: DepartmentDto[] }>(this.base, { params }),
    );
  }

  get(id: string): Promise<DepartmentDto> {
    return firstValueFrom(this.http.get<DepartmentDto>(`${this.base}/${id}`));
  }

  create(payload: CreateDepartmentPayload): Promise<DepartmentDto> {
    return firstValueFrom(this.http.post<DepartmentDto>(this.base, payload));
  }

  /**
   * LF69: delete a department; its people move to `moveTo` (a department id, or 'none').
   * The delete window shows its own error, so no global toast.
   */
  remove(id: string, moveTo: string | null): Promise<void> {
    const params = moveTo ? new HttpParams().set('move_to', moveTo) : new HttpParams();
    return firstValueFrom(this.http.delete<void>(`${this.base}/${id}`, { params, context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }

  update(id: string, payload: UpdateDepartmentPayload): Promise<DepartmentDto> {
    return firstValueFrom(this.http.patch<DepartmentDto>(`${this.base}/${id}`, payload));
  }
}
