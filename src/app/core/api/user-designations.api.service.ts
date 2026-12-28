import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Gender } from './org.types';

export type PlaceType = 'department' | 'region' | 'zone' | 'xetra' | 'mandal';

/** One place of the company's list (SW30). */
export interface PlaceDto {
  id: number;
  type: PlaceType;
  /** The company's finer kind, such as BSC Mandal. */
  kind: string;
  name: string;
  nameG: string | null;
  wing: Gender;
  /** The places above it, from the nearest up. */
  path: string[];
}
export interface UserDesignation {
  place: PlaceDto;
  designation: { id: number; name: string; dgName: string };
}
export interface DesignationPerson { id: string; name: string; employeeId: string | null; gender: Gender | null }
export interface UserDesignationsDto {
  user: DesignationPerson;
  /** The one the other screens show: the highest. */
  designation: string | null;
  items: UserDesignation[];
}
export interface DesignationAssignments {
  items: { user: DesignationPerson; items: UserDesignation[] }[];
  page: number;
  pageSize: number;
  totalItems: number;
}

function toParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(query)) if (v != null && v !== '') params = params.set(k, String(v));
  return params;
}

/** SW48: which designation a person holds in which place. */
@Injectable({ providedIn: 'root' })
export class UserDesignationsApiService {
  private http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  get(userId: string): Promise<UserDesignationsDto> {
    return firstValueFrom(this.http.get<UserDesignationsDto>(`${this.base}/users/${userId}/designations`));
  }

  assign(userId: string, designationId: number, placeIds: number[]): Promise<UserDesignationsDto> {
    return firstValueFrom(this.http.post<UserDesignationsDto>(`${this.base}/users/${userId}/designations`, { designationId, placeIds }));
  }

  remove(userId: string, item: UserDesignation): Promise<UserDesignationsDto> {
    return firstValueFrom(this.http.delete<UserDesignationsDto>(`${this.base}/users/${userId}/designations/${item.place.id}/${item.designation.id}`));
  }

  /** At most 50 places; `totalItems` tells how many there are. */
  places(query: { q?: string; type?: PlaceType; wing?: Gender }): Promise<{ items: PlaceDto[]; totalItems: number }> {
    return firstValueFrom(this.http.get<{ items: PlaceDto[]; totalItems: number }>(`${this.base}/places`, { params: toParams(query) }));
  }

  overview(query: { q?: string; designationId?: number | null; show?: string; page: number; pageSize: number }): Promise<DesignationAssignments> {
    return firstValueFrom(this.http.get<DesignationAssignments>(`${this.base}/designation-assignments`, { params: toParams(query) }));
  }
}
