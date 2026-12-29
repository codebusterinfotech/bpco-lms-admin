// SW4 client branding in the admin app (the build setting environment.brandName).
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { AuthLayoutComponent } from '../../layout/auth-layout/auth-layout.component';
import { BrandTitleStrategy, brandName, brandText, brandTitle, displayName } from './brand';
import { eventWord, roleBadge } from '../../features/audit/audit-view';

@Component({ template: '' })
class BlankPage {}

describe('SW4 client branding (admin app)', () => {
  afterEach(() => {
    environment.brandName = null;
  });

  it('BR-F01 SW4: without the setting the name and the page titles are ElevityHub', () => {
    expect(brandName()).toBeNull();
    expect(displayName()).toBe('ElevityHub');
    expect(brandTitle('Dashboard · ElevityHub Admin')).toBe('Dashboard · ElevityHub Admin');
  });

  it('BR-F02 SW4: with the setting the name and the page titles are the client\'s', () => {
    expect(brandName('BPCO')).toBe('BPCO');
    expect(displayName('BPCO')).toBe('BPCO');
    expect(brandTitle('Dashboard · ElevityHub Admin', 'BPCO')).toBe('Dashboard · BPCO Admin');
  });

  it('BR-F03 SW4: an empty setting counts as not set', () => {
    expect(brandName('')).toBeNull();
    expect(brandName('   ')).toBeNull();
    expect(displayName('  ')).toBe('ElevityHub');
    expect(brandTitle('Dashboard · ElevityHub Admin', ' ')).toBe('Dashboard · ElevityHub Admin');
  });

  it('BR-F04 SW4: the sign-in header shows the client\'s name', () => {
    environment.brandName = 'BPCO';
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthLayoutComponent);
    fixture.detectChanges();
    const mark: HTMLElement = fixture.nativeElement.querySelector('.wordmark');
    expect(mark.textContent?.trim()).toBe('BPCO');
  });

  it('BR-F05 SW4: without the setting the sign-in header says ElevityHub', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthLayoutComponent);
    fixture.detectChanges();
    const mark: HTMLElement = fixture.nativeElement.querySelector('.wordmark');
    expect(mark.textContent?.trim()).toBe('ElevityHub');
  });

  it('BR-F06 SW4: the browser tab title carries the client\'s name', async () => {
    environment.brandName = 'BPCO';
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: BlankPage, title: 'Dashboard · ElevityHub Admin' }]),
        { provide: TitleStrategy, useClass: BrandTitleStrategy },
      ],
    });
    await RouterTestingHarness.create('/');
    expect(TestBed.inject(Title).getTitle()).toBe('Dashboard · BPCO Admin');
  });

  it('BR-F07 SW60: a text names the client, with the right "a" or "an"', () => {
    expect(brandText('You already have an ElevityHub login.', 'BPCO')).toBe('You already have a BPCO login.');
    expect(brandText('You already have an ElevityHub login.', 'Acme')).toBe('You already have an Acme login.');
    expect(brandText('You already have an ElevityHub login.', null)).toBe('You already have an ElevityHub login.');
  });

  it('BR-F08 SW60: the footer before sign-in has the client\'s name and no ElevityHub links', () => {
    environment.brandName = 'BPCO';
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthLayoutComponent);
    fixture.detectChanges();
    const footer: HTMLElement = fixture.nativeElement.querySelector('.page-footer');
    expect(footer.textContent?.trim()).toBe('© 2026 BPCO');
    expect(footer.querySelectorAll('a').length).toBe(0);
    expect(fixture.nativeElement.innerHTML).not.toMatch(/elevityhub/i);
  });

  it('BR-F09 SW60: the audit log and the guide do not name ElevityHub', () => {
    expect(roleBadge('elevityhub')?.label).toBe('ElevityHub');
    environment.brandName = 'BPCO';
    expect(roleBadge('elevityhub')?.label).toBe('Support team');
    const row = { event: 'sign_in', result: 'failed', reason: 'wrong_password', attempt_no: 1, source: 'central', method: 'password' } as const;
    expect(eventWord(row)).toContain('at the shared sign-in page');
    expect(eventWord({ ...row, event: 'two_factor_reset_approved', result: 'success' })).toBe('Two-step reset approved by BPCO support');
  });
});
