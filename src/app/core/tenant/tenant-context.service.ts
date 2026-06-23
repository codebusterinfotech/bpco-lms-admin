// src/app/core/tenant/tenant-context.service.ts
import { Injectable } from '@angular/core';

/**
 * Resolves the tenant subdomain from window.location.hostname.
 * Mirrors the learner repo's service by intent (duplicated, not shared).
 */
@Injectable({ providedIn: 'root' })
export class TenantContextService {
  private _subdomain: string | null = null;

  constructor() {
    const host = window.location.hostname;
    const parts = host.split('.');

    if (parts.length >= 3) {
      const candidate = parts[0].toLowerCase();
      if (!['www', 'api'].includes(candidate)) {
        this._subdomain = candidate;
      }
    }
  }

  get subdomain(): string | null {
    return this._subdomain;
  }

  get hasTenant(): boolean {
    return this._subdomain !== null;
  }

  get isSuperAdmin(): boolean {
    return this._subdomain === 'admin';
  }
}
