// src/app/shared/billing-link.directive.ts
import { Directive, HostListener, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';

/**
 * Billing links ("Choose a plan", "Renew now", "Upgrade your plan") into the
 * customer portal (BP-3.7). The href stays the plain portal address; a normal
 * click asks the API for a fresh one-time link that signs the owner in there
 * (valid 30 s, so it can't be baked into the page) and goes to it. Opening in a
 * new tab, or any error, falls back to the plain address.
 */
@Directive({
  selector: 'a[appBillingLink]',
  standalone: true,
})
export class BillingLinkDirective {
  private auth = inject(AuthService);
  private busy = false;

  @HostListener('click', ['$event'])
  async onClick(event: MouseEvent): Promise<void> {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (this.busy) return;
    this.busy = true;
    const plain = (event.currentTarget as HTMLAnchorElement | null)?.href ?? '';
    try {
      const { url } = await this.auth.billingLink();
      this.go(url);
    } catch {
      if (plain) this.go(plain);
    } finally {
      this.busy = false;
    }
  }

  /** Full-page navigation (the portal is another site). Separate for tests. */
  go(url: string): void {
    window.location.assign(url);
  }
}
