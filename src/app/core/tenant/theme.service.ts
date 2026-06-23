// src/app/core/tenant/theme.service.ts
import { Injectable } from '@angular/core';

/**
 * Applies the tenant's brand color at runtime by overriding the
 * --color-tenant-brand CSS variable. Phase 0 skeleton — the brand color is
 * fetched from tenant settings in a later module.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  applyTenantBrand(hexColor: string | null): void {
    const root = document.documentElement;
    if (hexColor) {
      root.style.setProperty('--color-tenant-brand', hexColor);
    } else {
      root.style.removeProperty('--color-tenant-brand');
    }
  }
}
