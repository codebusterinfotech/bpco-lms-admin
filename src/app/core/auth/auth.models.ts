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
}
