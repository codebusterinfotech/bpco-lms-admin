// src/app/core/auth/auth.models.ts

/** Compact user used across the admin shell (login response + topbar/guard). */
export interface AdminCurrentUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  roles: string[];
  tenantId: string;
  subdomain: string;
}

/** POST /auth/login response. */
export interface LoginResponse {
  user: AdminCurrentUser;
  redirectTo: string;
  /** Workspace requires 2FA for admins and this admin has not enrolled (DEC-24). */
  twoFactorSetupRequired?: boolean;
  /** Admin set a temporary password: choose your own first (BP-1.3). */
  passwordChangeRequired?: boolean;
}

/**
 * POST /auth/login when the account has TOTP on: no cookies were set, and the
 * challenge token must be redeemed at /auth/2fa/verify within expiresInSec.
 */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challengeToken: string;
  expiresInSec: number;
}

/** Login either completes or hands back a second-factor challenge. */
export type LoginResult = LoginResponse | TwoFactorChallenge;

export function isTwoFactorChallenge(res: LoginResult): res is TwoFactorChallenge {
  return (res as TwoFactorChallenge).twoFactorRequired === true;
}

/** GET /auth/2fa/status */
export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  pendingSetup: boolean;
  recoveryCodesRemaining: number;
  /** The account has a password, so setting 2FA up asks for it (SEC54); false for Google only. */
  hasPassword?: boolean;
}

/** POST /auth/2fa/setup — shown once, during enrolment. */
export interface TwoFactorSetup {
  secret: string;
  uri: string;
  qrDataUrl: string;
}

/** POST /me/password-change/request */
export interface PasswordChangeRequestResult {
  method: 'link' | 'otp';
  /** Masked address the link or code went to. */
  sentTo: string;
  expiresInMin: number;
}

/** POST /auth/refresh response. */
export interface RefreshResponse {
  user: AdminCurrentUser;
}

/** GET /me — full current-user profile + tenant + derived permissions. */
export interface MeResponse {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  designation: string | null;
  employeeId: string | null;
  joiningDate: string | null;
  departmentId: string | null;
  departmentName: string | null;
  managerId: string | null;
  managerName: string | null;
  roles: string[];
  tenantId: string;
  tenant: {
    id: string;
    name: string;
    subdomain: string;
    logoUrl: string | null;
    primaryColor: string;
    kind: string;
    status: string;
  };
  permissions: {
    canManageUsers: boolean;
    canManageCourses: boolean;
    canManageBilling: boolean;
    canViewReports: boolean;
  };
  unreadNotificationCount: number;
  /** Workspace requires 2FA for admins and this admin has not enrolled (DEC-24). */
  twoFactorSetupRequired?: boolean;
  /** Admin set a temporary password: choose your own first (BP-1.3). */
  passwordChangeRequired?: boolean;
}

/** GET /workspace-status (BP-1.7): status and dates for banners and the paused page. */
export interface WorkspaceStatusInfo {
  status: 'trial' | 'active' | 'grace' | 'paused' | 'suspended';
  trialEndsAt: string | null;
  graceEndsAt: string | null;
  pausedAt: string | null;
  pauseReason: 'trial_ended' | 'payment_due' | 'cancelled' | 'refunded' | null;
  deletesAt: string | null;
  /** SW1 single-workspace mode: null (no customer portal), so no billing link is shown. */
  billingUrl: string | null;
  /** BP-1.8: users and storage against the plan limits (max null = no limit). */
  usage?: {
    users: { used: number; max: number | null };
    storage: { usedBytes: number; maxBytes: number | null };
  };
  /** BP-1.8: feature flags; a missing flag = on. */
  features?: Record<string, boolean>;
}
