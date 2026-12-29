// src/app/layout/auth-layout/auth-layout.component.ts
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { brandName, displayName } from '../../core/brand/brand';

/**
 * Shared chrome for the admin auth screens (login / forgot / reset / forbidden):
 * top brand bar, centered card, and a page footer. Each screen renders its own
 * in-card header (login uses a large centered tenant header; forgot/reset use a
 * compact tenant chip). Matches admin-ui-packet/mockups/admin-*-desktop.html.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet],
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  /** SW4: the name in the top bar, the client's when one is set. */
  protected readonly appName = displayName();
  /** SW60: with a client name the footer has no ElevityHub name or links. */
  protected readonly clientName = brandName();
}
