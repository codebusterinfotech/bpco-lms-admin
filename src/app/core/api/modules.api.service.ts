// src/app/core/api/modules.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ModuleDto } from './course.types';
import { OwnMessage, ownMessageContext } from './skip-error-toast';

export interface CreateModulePayload {
  title: string;
  description?: string | null;
  sort_order?: number;
}
export type UpdateModulePayload = Partial<{
  title: string;
  description: string | null;
  unlock_offset_days: number | null;
  unlock_date: string | null;
}>;

/** Module 3 module endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class ModulesApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  create(courseId: string, payload: CreateModulePayload, opts: OwnMessage = {}): Promise<ModuleDto> {
    return firstValueFrom(
      this.http.post<ModuleDto>(`${this.base}/courses/${courseId}/modules`, payload, { context: ownMessageContext(opts) }),
    );
  }
  update(moduleId: string, payload: UpdateModulePayload, opts: OwnMessage = {}): Promise<ModuleDto> {
    return firstValueFrom(this.http.patch<ModuleDto>(`${this.base}/modules/${moduleId}`, payload, { context: ownMessageContext(opts) }));
  }
  remove(moduleId: string, opts: OwnMessage = {}): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/modules/${moduleId}`, { context: ownMessageContext(opts) }));
  }
  reorder(courseId: string, moduleIds: string[], opts: OwnMessage = {}): Promise<ModuleDto[]> {
    return firstValueFrom(
      this.http.patch<ModuleDto[]>(`${this.base}/courses/${courseId}/modules/reorder`, {
        module_ids: moduleIds,
      }, { context: ownMessageContext(opts) }),
    );
  }
}
