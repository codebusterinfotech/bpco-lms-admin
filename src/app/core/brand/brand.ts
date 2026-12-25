// SW4 client branding: the name the screens show.
//
// The build setting `environment.brandName` is the client's name. With it set, the screens show that
// name in place of "ElevityHub" (sign-in header, sidebar logo text, Guide header, browser tab) and the
// build copies the client's image files from `brand/bpco/` over the product's (see `angular.json`).
// With it null the app is the normal product, and that is what the test suites run.
import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { environment } from '../../../environments/environment';

/** The product's own name, as the route titles and texts in the code write it. */
export const PRODUCT_NAME = 'ElevityHub';

/** The client's name, or null for the normal product. `configured` is passed in by tests. */
export function brandName(configured: string | null = environment.brandName): string | null {
  return (configured ?? '').trim() || null;
}

/** The name the screens show: the client's, else ElevityHub. */
export function displayName(configured: string | null = environment.brandName): string {
  return brandName(configured) ?? PRODUCT_NAME;
}

/** A page title with the client's name in place of ElevityHub ("Dashboard · ElevityHub Admin" becomes "Dashboard · BPCO Admin"). */
export function brandTitle(title: string, configured: string | null = environment.brandName): string {
  const name = brandName(configured);
  return name ? title.split(PRODUCT_NAME).join(name) : title;
}

/** Sets the browser tab title from the route, with the client's name. Used only when a client name is set. */
@Injectable()
export class BrandTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);
    if (title !== undefined) this.title.setTitle(brandTitle(title));
  }
}
