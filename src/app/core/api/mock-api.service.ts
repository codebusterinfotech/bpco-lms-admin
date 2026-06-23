// src/app/core/api/mock-api.service.ts
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Phase 0 only. Serves static fixtures from src/assets/fixtures while the
 * backend is being built. Toggle via environment.enableMockApi. Removed/ignored
 * once real API integration lands in Module 1.
 */
@Injectable({ providedIn: 'root' })
export class MockApiService {
  get enabled(): boolean {
    return environment.enableMockApi;
  }

  async loadFixture<T>(name: string): Promise<T> {
    const res = await fetch(`assets/fixtures/${name}.json`);
    if (!res.ok) {
      throw new Error(`Fixture not found: ${name}`);
    }
    return (await res.json()) as T;
  }
}
