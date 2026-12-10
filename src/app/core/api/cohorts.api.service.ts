// src/app/core/api/cohorts.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated, Ref } from './org.types';
import { PAGE_MAX, allPages } from './all-pages';

export interface CohortDto {
  id: string;
  name: string;
  description: string | null;
  status: 'active' | 'archived';
  memberCount: number;
  createdBy: Ref;
  archivedBy: Ref | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CohortMemberDto {
  id: string;
  name: string;
  email: string;
  status: string;
  department: Ref | null;
  roles: string[];
  addedAt: string;
  addedBy: Ref | null;
}

export interface AddMembersResult {
  cohort: CohortDto;
  added: number;
  alreadyMembers: number;
  skippedDeactivated: number;
}

export interface CohortsQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
  status?: string;
}

/** Module 2 cohort endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class CohortsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/cohorts`;

  list(query: CohortsQuery): Promise<Paginated<CohortDto>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<Paginated<CohortDto>>(this.base, { params }));
  }

  /** OP162: every cohort that matches, for pickers and filters (the API sends at most 100 a page). */
  listAll(query: Omit<CohortsQuery, 'page' | 'pageSize'> = {}): Promise<CohortDto[]> {
    return allPages((page) => this.list({ ...query, page, pageSize: PAGE_MAX }));
  }

  get(id: string): Promise<CohortDto> {
    return firstValueFrom(this.http.get<CohortDto>(`${this.base}/${id}`));
  }

  create(payload: { name: string; description?: string }): Promise<CohortDto> {
    return firstValueFrom(this.http.post<CohortDto>(this.base, payload));
  }

  update(id: string, payload: { name?: string; description?: string | null }): Promise<CohortDto> {
    return firstValueFrom(this.http.patch<CohortDto>(`${this.base}/${id}`, payload));
  }

  archive(id: string): Promise<CohortDto> {
    return firstValueFrom(this.http.post<CohortDto>(`${this.base}/${id}/archive`, {}));
  }

  members(id: string): Promise<{ items: CohortMemberDto[] }> {
    return firstValueFrom(this.http.get<{ items: CohortMemberDto[] }>(`${this.base}/${id}/members`));
  }

  addMembers(id: string, payload: { userIds?: string[]; departmentIds?: string[] }): Promise<AddMembersResult> {
    return firstValueFrom(this.http.post<AddMembersResult>(`${this.base}/${id}/members`, payload));
  }

  removeMember(id: string, userId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/${id}/members/${userId}`));
  }
}
