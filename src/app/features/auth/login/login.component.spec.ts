// Admin sign-in page without Google sign-in (SW22, the build setting environment.googleSignIn).
// The sign-in call and the workspace are mocked.
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { environment as prodBuild } from '../../../../environments/environment.prod';
import { environment as singleBuild } from '../../../../environments/environment.single';
import { environment as stagingBuild } from '../../../../environments/environment.staging';
import { AuthService } from '../../../core/auth/auth.service';
import { googleSignIn } from '../../../core/auth/google-sign-in';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';
import { LoginComponent } from './login.component';

describe('LoginComponent: Google sign-in (SW22)', () => {
  const normal = environment.googleSignIn;

  afterEach(() => {
    environment.googleSignIn = normal;
  });

  async function open(google: boolean) {
    environment.googleSignIn = google;
    const login = vi.fn();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login } },
        { provide: TenantContextService, useValue: { subdomain: 'bpco', isSingleWorkspace: true } },
      ],
    });
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    /** Sends the form with a password the API refuses, and gives the message the page shows. */
    const wrongPassword = async (): Promise<string> => {
      login.mockRejectedValue(
        new HttpErrorResponse({
          status: 401,
          error: { statusCode: 401, code: 'AUTH_INVALID_CREDENTIALS', message: 'Invalid credentials' },
        }),
      );
      fixture.componentInstance.form.setValue({ email: 'admin@bpco.test', password: 'wrong', keepSignedIn: true });
      await fixture.componentInstance.submit();
      fixture.detectChanges();
      await fixture.whenStable();
      return el.querySelector('.login-error span')?.textContent?.trim() ?? '';
    };
    return {
      el,
      wrongPassword,
      googleButton: () => el.querySelector<HTMLAnchorElement>('[data-testid="google-signin"]'),
      divider: () => el.querySelector('.login-divider'),
    };
  }

  it('GSI-F01 SW22: with Google sign-in off the page has no "Continue with Google" button and no "or" line', async () => {
    const page = await open(false);
    expect(page.googleButton()).toBeNull();
    expect(page.divider()).toBeNull();
    expect(page.el.textContent).not.toContain('Google');
    // The password sign-in is all there.
    expect(page.el.querySelector('#email')).not.toBeNull();
    expect(page.el.querySelector('#password')).not.toBeNull();
    expect(page.el.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Sign in');
    expect(page.el.querySelector('a[href="/forgot-password"]')?.textContent?.trim()).toBe('Forgot password?');
  });

  it('GSI-F02 SW22: with it on (the normal product) the button is there and starts Google for this workspace and the admin app', async () => {
    const page = await open(true);
    expect(page.divider()?.textContent?.trim()).toBe('or');
    const button = page.googleButton();
    expect(button?.textContent?.trim()).toBe('Continue with Google');
    const url = new URL(button!.href);
    expect(url.pathname).toBe('/api/v1/auth/google/initiate');
    expect(url.searchParams.get('from')).toBe('bpco');
    expect(url.searchParams.get('to')).toBe('admin');
  });

  it('GSI-F03 SW22: with it off a wrong password is answered without a word about Google', async () => {
    const page = await open(false);
    expect(await page.wrongPassword()).toBe('Invalid email or password.');
  });

  it('GSI-F04 SW22: with it on the answer still points to "Continue with Google"', async () => {
    const page = await open(true);
    expect(await page.wrongPassword()).toBe(
      'Invalid email or password. If you usually sign in with Google, use Continue with Google.',
    );
  });

  it('GSI-F07 SW22: with it off, an address that carries a Google sign-in problem gets a plain message', async () => {
    history.replaceState(null, '', '/admin/login?error=AUTH_GOOGLE_EMAIL_NOT_FOUND');
    const page = await open(false);
    expect(page.el.querySelector('.login-error span')?.textContent?.trim()).toBe(
      'Sign-in failed. Please sign in with your email and password.',
    );
    expect(window.location.search).toBe(''); // the problem is shown once, as before
  });

  it('GSI-F08 SW22: with it on, the Google sign-in problem is named as before', async () => {
    history.replaceState(null, '', '/admin/login?error=AUTH_GOOGLE_EMAIL_NOT_FOUND');
    const page = await open(true);
    expect(page.el.querySelector('.login-error span')?.textContent?.trim()).toBe(
      'No ElevityHub account for this Google email. Ask your company admin to add you.',
    );
    expect(window.location.search).toBe('');
  });

  it('GSI-F05 SW22: the builds of this copy have Google sign-in off; the normal build, which the tests run, has it on', () => {
    expect(singleBuild.googleSignIn).toBe(false);
    expect(stagingBuild.googleSignIn).toBe(false);
    expect(prodBuild.googleSignIn).toBe(false);
    expect(normal).toBe(true);
  });

  it('GSI-F06 SW22: only a plain true switches it on', () => {
    expect(googleSignIn(true)).toBe(true);
    expect(googleSignIn(false)).toBe(false);
    expect(googleSignIn(undefined as unknown as boolean)).toBe(googleSignIn());
    expect(googleSignIn(null as unknown as boolean)).toBe(false);
    expect(googleSignIn('true' as unknown as boolean)).toBe(false);
  });
});
