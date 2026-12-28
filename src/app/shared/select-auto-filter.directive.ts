// src/app/shared/select-auto-filter.directive.ts
import { Directive, DoCheck, booleanAttribute, inject, input } from '@angular/core';
import { Select } from 'primeng/select';

/**
 * System-wide rule: any dropdown (p-select) with more than 5 options becomes
 * searchable automatically. Applied by importing this directive alongside Select.
 * SW36: `serverSearch` keeps the search box however few options are left (the server does the search).
 */
@Directive({
  // Element selector on purpose: it must attach to every PrimeNG p-select without an extra attribute.
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: 'p-select',
  standalone: true,
})
export class SelectAutoFilterDirective implements DoCheck {
  private readonly select = inject(Select, { self: true });

  readonly serverSearch = input(false, { transform: booleanAttribute });

  ngDoCheck(): void {
    const count = Array.isArray(this.select.options) ? this.select.options.length : 0;
    const shouldFilter = this.serverSearch() || count > 5;
    if (this.select.filter !== shouldFilter) {
      this.select.filter = shouldFilter;
      if (shouldFilter && !this.select.filterPlaceholder) {
        this.select.filterPlaceholder = 'Search…';
      }
    }
  }
}
