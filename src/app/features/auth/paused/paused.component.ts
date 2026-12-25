// src/app/features/auth/paused/paused.component.ts
import { BillingLinkDirective } from '../../../shared/billing-link.directive';
import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

const REASON_TEXT: Record<string, string> = {
  trial_ended: 'Your free trial has ended.',
  payment_due: 'The renewal payment was not received.',
  cancelled: 'The subscription was cancelled.',
  refunded: 'The payment was refunded.',
};

/**
 * "Workspace paused" — `/paused` (BP-1.7, DEC-3, DEC-16). While the workspace
 * is paused the admin can open only this page: why, until when the data is
 * kept, and "Choose a plan" (customer portal). Everyone else is blocked by the API.
 */
@Component({
  selector: 'app-paused',
  imports: [DatePipe, BillingLinkDirective],
  template: `
    <div class="paused">
      <h1 class="page-title">Your workspace is paused</h1>
      @if (reason(); as r) {
        <p class="page-subtitle" data-testid="paused-reason">{{ r }}</p>
      }
      <p class="page-subtitle">
        Learners and other staff can't sign in until you choose a plan.
        @if (ws()?.deletesAt; as deletesAt) {
          <span data-testid="paused-deletes">Your data is kept until <strong>{{ deletesAt | date: 'd MMM y' }}</strong>, then deleted.</span>
        }
      </p>
      @if (ws()?.billingUrl; as url) {
        <a class="btn-primary paused__cta" [href]="url" appBillingLink data-testid="paused-choose-plan">Choose a plan</a>
      }
      <button type="button" class="link paused__signout" (click)="signOut()">Sign out</button>
    </div>
  `,
  styles: [
    `
      .paused {
        display: flex;
        flex-direction: column;
        gap: 12px;
        text-align: center;
      }
      .paused__cta {
        display: inline-flex;
        justify-content: center;
        text-decoration: none;
        margin-top: 8px;
      }
      .paused__signout {
        background: none;
        border: 0;
        cursor: pointer;
        font: inherit;
      }
    `,
  ],
})
export class PausedComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  protected readonly ws = this.auth.workspace;
  protected readonly reason = computed(() => REASON_TEXT[this.ws()?.pauseReason ?? ''] ?? null);

  async signOut(): Promise<void> {
    await this.auth.logout();
    void this.router.navigate(['/login'], { replaceUrl: true });
  }
}
