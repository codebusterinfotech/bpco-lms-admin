// src/app/core/platform/platform.service.ts
import { Injectable } from '@angular/core';

export type Viewport = 'desktop' | 'tablet' | 'mobile';

/**
 * Reports viewport class for the desktop-first admin UI (see CLAUDE.md Pattern 8):
 * desktop ≥1024px, tablet 768–1023px, mobile <768px (minimal notice).
 */
@Injectable({ providedIn: 'root' })
export class PlatformService {
  get viewport(): Viewport {
    const w = window.innerWidth;
    if (w >= 1024) return 'desktop';
    if (w >= 768) return 'tablet';
    return 'mobile';
  }

  get isMobile(): boolean {
    return this.viewport === 'mobile';
  }
}
