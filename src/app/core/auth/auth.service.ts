// src/app/core/auth/auth.service.ts
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { AdminCurrentUser } from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  private _currentUser = signal<AdminCurrentUser | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

  // Stubs — Module 1 (Auth & Sessions) wires these to the backend.
  async login(_email: string, _password: string): Promise<void> {
    throw new Error('Not yet implemented — wire in Module 1');
  }

  // Clears local auth state. Safe to call from the ErrorInterceptor on a 401.
  async logout(): Promise<void> {
    this._currentUser.set(null);
  }

  async refreshUser(): Promise<AdminCurrentUser | null> {
    return null;
  }

  /**
   * Request a password reset link. The backend endpoint always returns 200
   * (anti-enumeration), so callers should show the success state regardless.
   * Phase 0 stub — wired to POST /auth/forgot-password in Module 1.
   */
  async requestPasswordReset(_email: string): Promise<void> {
    return;
  }

  /**
   * Complete a password reset with the token from the email link.
   * On success the backend revokes all sessions and does NOT auto-login.
   * Phase 0 stub — wired to POST /auth/reset-password in Module 1.
   */
  async resetPassword(_token: string, _newPassword: string): Promise<void> {
    return;
  }

  get isAuthenticated(): boolean {
    return this._currentUser() !== null;
  }

  get isAdminRole(): boolean {
    const roles = this._currentUser()?.roles ?? [];
    return roles.includes('tenant_admin') || roles.includes('super_admin');
  }
}
