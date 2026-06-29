// src/app/core/api/org.types.ts
// Shape mirrors the Module 2 backend DTOs (backend-packet/api-spec.md §4–§6).

export type UserStatus = 'active' | 'locked' | 'deactivated' | 'pending_invite';
export type AssignableRole = 'tenant_admin' | 'instructor' | 'learner';

export interface Ref {
  id: string;
  name: string;
}

export interface UserDto {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  roles: AssignableRole[];
  department: Ref | null;
  designation: string | null;
  employeeId: string | null;
  mobile: string | null;
  manager: Ref | null;
  isDepartmentHead: boolean;
  invitedAt: string | null;
  inviteAcceptedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  inviteExpired?: boolean;
}

export interface UserDetailDto extends UserDto {
  lastLoginAt: string | null;
  lastLoginCountry: string | null;
  invitedBy: Ref | null;
  joiningDate: string | null;
  inviteExpired: boolean;
  inviteResentCount: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface DepartmentDto {
  id: string;
  name: string;
  shortCode: string | null;
  description: string | null;
  departmentHead: Ref | null;
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  email: string;
  name: string;
  roles: AssignableRole[];
  departmentId?: string;
  designation?: string;
  employeeId?: string;
  mobile?: string;
  managerId?: string;
  setAsDepartmentHead?: boolean;
}

export type UpdateUserPayload = Partial<{
  email: string;
  name: string;
  roles: AssignableRole[];
  departmentId: string | null;
  designation: string | null;
  employeeId: string | null;
  mobile: string | null;
}>;

export interface UsersQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
  status?: string;
  role?: string;
  departmentId?: string;
}
