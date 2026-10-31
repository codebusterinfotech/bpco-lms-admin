// Unit tests for the admin shell guard, incl. "Require 2FA for admins" (DEC-24).
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, convertToParamMap, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { AuthService } from './auth.service';
import { adminRoleGuard, CHOOSE_PASSWORD_URL, guestGuard, PAUSED_PATH, TWO_FACTOR_SETUP_PATH } from './role.guard';

describe('guestGuard', () => {
  const auth = { isAuthenticated: true, canAccessApp: true };

  const run = (query: Record<string, string> = {}) =>
    TestBed.runInInjectionContext(() =>
      guestGuard({ queryParamMap: convertToParamMap(query) } as never, {} as never),
    );

  beforeEach(() => {
    auth.isAuthenticated = true;
    auth.canAccessApp = true;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
  });

  it('a typed /login with a live session goes to the app', () => {
    const res = run();
    expect(res instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(res as UrlTree)).toBe('/');
  });

  it('a signed-out visitor sees the form', () => {
    auth.isAuthenticated = false;
    expect(run()).toBe(true);
  });

  it('a learner signed in without admin access sees the form, not a loop', () => {
    auth.canAccessApp = false;
    expect(run()).toBe(true);
  });

  it('an in-app navigation passes', () => {
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({ previousNavigation: {} } as never);
    expect(run()).toBe(true);
  });

  it('a Google error stays on the page', () => {
    expect(run({ error: 'AUTH_GOOGLE_EMAIL_NOT_FOUND' })).toBe(true);
  });
});

describe('adminRoleGuard', () => {
  const setupRequired = signal(false);
  const passwordChange = signal(false);
  const workspace = signal<{ status: string } | null>(null);
  const auth = {
    isAuthenticated: true,
    canAccessApp: true,
    twoFactorSetupRequired: setupRequired,
    passwordChangeRequired: passwordChange,
    workspace,
  };

  const run = (url: string) =>
    TestBed.runInInjectionContext(() => adminRoleGuard({} as never, { url } as never));

  beforeEach(() => {
    setupRequired.set(false);
    passwordChange.set(false);
    workspace.set(null);
    auth.isAuthenticated = true;
    auth.canAccessApp = true;
    TestBed.configureTestingModule({
      providers: [
        // Stub targets the guard may navigate to.
        provideRouter([
          { path: 'login', children: [] },
          { path: 'forbidden', children: [] },
        ]),
        { provide: AuthService, useValue: auth },
      ],
    });
  });

  it('lets an admin in normally', () => {
    expect(run('/users')).toBe(true);
  });

  it('keeps an admin who must set up 2FA on the security page', () => {
    setupRequired.set(true);
    const res = run('/users');
    expect(res instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(res as UrlTree)).toBe(TWO_FACTOR_SETUP_PATH);
  });

  it('allows the security page itself while setup is required', () => {
    setupRequired.set(true);
    expect(run(TWO_FACTOR_SETUP_PATH)).toBe(true);
  });

  it('sends an admin with a temporary password to "choose your own" first (BP-1.3)', () => {
    vi.stubGlobal('location', { ...window.location, href: '' });
    passwordChange.set(true);
    setupRequired.set(true);
    expect(run('/users')).toBe(false);
    expect(window.location.href).toBe(CHOOSE_PASSWORD_URL);
    vi.unstubAllGlobals();
  });

  it('keeps the admin of a paused workspace on the paused page (BP-1.7)', () => {
    workspace.set({ status: 'paused' });
    const res = run('/users');
    expect(res instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(res as UrlTree)).toBe(PAUSED_PATH);
  });

  it('sends a signed-out visitor to login', () => {
    auth.isAuthenticated = false;
    expect(run('/users')).toBe(false);
  });
});
