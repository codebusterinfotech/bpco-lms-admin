// SW4 client branding in the admin app (the build setting environment.brandName).
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { AuthLayoutComponent } from '../../layout/auth-layout/auth-layout.component';
import { BrandTitleStrategy, brandName, brandTitle, displayName } from './brand';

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
});
