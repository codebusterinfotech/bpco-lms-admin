// Unit tests for the Billing link helper (BP-3.7): a normal click asks for a
// fresh one-time link and goes there; new-tab clicks and errors use the plain link.
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AuthService } from '../core/auth/auth.service';
import { BillingLinkDirective } from './billing-link.directive';

@Component({
  standalone: true,
  imports: [BillingLinkDirective],
  template: `<a href="https://account.example.test/billing" appBillingLink>Choose a plan</a>`,
})
class HostComponent {}

describe('BillingLinkDirective', () => {
  let billingLink: ReturnType<typeof vi.fn>;
  let directive: BillingLinkDirective;
  let go: ReturnType<typeof vi.spyOn>;
  let anchor: HTMLAnchorElement;

  beforeEach(() => {
    billingLink = vi.fn();
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [{ provide: AuthService, useValue: { billingLink } }] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.debugElement.query(By.directive(BillingLinkDirective));
    directive = el.injector.get(BillingLinkDirective);
    go = vi.spyOn(directive, 'go').mockImplementation(() => undefined);
    anchor = el.nativeElement as HTMLAnchorElement;
  });

  const click = (init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
    anchor.dispatchEvent(event);
    return event;
  };

  it('a normal click goes to the fresh one-time link', async () => {
    billingLink.mockResolvedValue({ url: 'https://account.example.test/auth/lms?t=abc', signedIn: true });
    const event = click();
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('https://account.example.test/auth/lms?t=abc'));
  });

  it('if the link cannot be made, the plain portal address is used', async () => {
    billingLink.mockRejectedValue(new Error('offline'));
    click();
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('https://account.example.test/billing'));
  });

  it('opening in a new tab keeps the plain link (no API call)', () => {
    const event = click({ ctrlKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(billingLink).not.toHaveBeenCalled();
  });
});
