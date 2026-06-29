// src/app/core/api/users.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateUserPayload,
  Paginated,
  UpdateUserPayload,
  UserDetailDto,
  UserDto,
  UsersQuery,
} from './org.types';

/** Module 2 user-management endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/users`;

  list(query: UsersQuery): Promise<Paginated<UserDto>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<Paginated<UserDto>>(this.base, { params }));
  }

  get(id: string): Promise<UserDetailDto> {
    return firstValueFrom(this.http.get<UserDetailDto>(`${this.base}/${id}`));
  }

  create(payload: CreateUserPayload): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(this.base, payload));
  }

  update(id: string, payload: UpdateUserPayload): Promise<UserDto> {
    return firstValueFrom(this.http.patch<UserDto>(`${this.base}/${id}`, payload));
  }

  resendInvite(id: string): Promise<{ invitedAt: string; expiresAt: string }> {
    return firstValueFrom(
      this.http.post<{ invitedAt: string; expiresAt: string }>(`${this.base}/${id}/resend-invite`, {}),
    );
  }

  deactivate(id: string): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(`${this.base}/${id}/deactivate`, {}));
  }

  reactivate(id: string): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(`${this.base}/${id}/reactivate`, {}));
  }
}
