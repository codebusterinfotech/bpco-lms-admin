// src/app/core/api/categories.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategoryDto, CreateCategoryPayload } from './course.types';

/** Module 3 course-category endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class CategoriesApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/categories`;

  list(): Promise<{ items: CategoryDto[] }> {
    return firstValueFrom(this.http.get<{ items: CategoryDto[] }>(this.base));
  }
  create(payload: CreateCategoryPayload): Promise<CategoryDto> {
    return firstValueFrom(this.http.post<CategoryDto>(this.base, payload));
  }
  update(id: string, payload: Partial<CreateCategoryPayload>): Promise<CategoryDto> {
    return firstValueFrom(this.http.patch<CategoryDto>(`${this.base}/${id}`, payload));
  }
  remove(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/${id}`));
  }
}
