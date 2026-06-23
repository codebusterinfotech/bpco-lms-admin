// src/app/core/api/api-client.service.ts
import { Injectable } from '@angular/core';

/**
 * Thin base for API access. Once the backend publishes openapi.json, the
 * generated client (src/app/api-client) becomes the primary surface
 * (see CLAUDE.md Pattern 1). This holds the base URL until then.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  get baseUrl(): string {
    return `${window.location.origin}/api/v1`;
  }
}
