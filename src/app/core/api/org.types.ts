// src/app/core/api/org.types.ts
// Shape mirrors the Module 2 backend DTOs (backend-packet/api-spec.md §4–§6).

export type UserStatus = 'active' | 'locked' | 'deactivated' | 'pending_invite';
export type AssignableRole = 'tenant_admin' | 'manager' | 'instructor' | 'learner';

export interface Ref {
  id: string;
  name: string;
}

/** SW45: the gender of a person; null = not known. */
export type Gender = 'male' | 'female';

export const GENDER_OPTIONS: { label: string; value: Gender }[] = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
];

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
  gender: Gender | null;
  manager: Ref | null;
  isDepartmentHead: boolean;
  /** LF48: the departments this person heads (set on the Departments page). */
  headOfDepartments?: { id: string; name: string }[];
  invitedAt: string | null;
  inviteAcceptedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  inviteExpired?: boolean;
  // M5 §1 optional aggregate columns (present when include_columns requested)
  activeCount?: number;
  completedCount?: number;
  overdueCount?: number;
  lastActivity?: string | null;
}

export interface UserDetailDto extends UserDto {
  lastLoginAt: string | null;
  lastLoginCountry: string | null;
  invitedBy: Ref | null;
  joiningDate: string | null;
  inviteExpired: boolean;
  inviteResentCount: number;
  /** From GET /users/:id only: 2FA state and whether this workspace's admin may turn it off (DEC-24). */
  twoFactor?: { enabled: boolean; adminCanDisable: boolean };
  /** From GET /users/:id only: admin may set this person's password (one workspace only, BP-1.3). */
  canSetPassword?: boolean;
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
  gender?: Gender;
  managerId?: string;
  setAsDepartmentHead?: boolean;
  /** Set a password now instead of sending an invite (BP-1.3). */
  password?: string;
  /** With password: must choose their own at first sign-in (default true). */
  mustChangePassword?: boolean;
}

/** POST /users response: the user plus how they were added (BP-1.3). */
export interface CreateUserResult extends UserDto {
  /** The email already had an ElevityHub login: invite sent, any password ignored. */
  existingAccount: boolean;
  /** The admin's password was set; the person is active, no invite. */
  passwordSet: boolean;
}

/** One sheet row sent to POST /users/import (BP-1.3). */
export interface ImportUserRow {
  name?: string;
  email?: string;
  password?: string;
  department?: string;
  role?: string;
  designation?: string;
  employeeId?: string;
  mobile?: string;
}

export type ImportRowResult = 'added_with_password' | 'invite_sent' | 'existing_login_invited' | 'skipped' | 'error';

export interface ImportRowReport {
  /** 0-based position in the rows sent. */
  index: number;
  email: string;
  name: string;
  result: ImportRowResult;
  message?: string;
  roles?: AssignableRole[];
  department?: string | null;
  newDepartment?: boolean;
}

export interface ImportReport {
  dryRun: boolean;
  rows: ImportRowReport[];
  counts: Record<ImportRowResult, number>;
  newDepartments: { name: string; rows: number }[];
}

export type UpdateUserPayload = Partial<{
  email: string;
  name: string;
  roles: AssignableRole[];
  departmentId: string | null;
  designation: string | null;
  employeeId: string | null;
  mobile: string | null;
  gender: Gender | null;
  /** LF48: must hold the Manager role; null removes. */
  managerId: string | null;
}>;

export interface UsersQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
  status?: string;
  role?: string;
  departmentId?: string;
  // M5 §1 extensions
  managerId?: string;
  enrolmentStatus?: string;
  enrolledInCourseId?: string;
  progressMin?: number;
  progressMax?: number;
  includeColumns?: string;
}

export interface UserTabPage<T> {
  data: T[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
  scope: string;
}
export interface UserEnrolmentRow {
  enrolment_id: string;
  course_id: string;
  course_title: string;
  source_type: string;
  status: string;
  progress_percent: number;
  enrolled_at: string | null;
  due_date: string | null;
  completed_at: string | null;
  last_activity_at: string | null;
  is_overdue: boolean;
}
export interface UserQuizRow {
  attempt_id: string;
  course_id: string;
  course_title: string;
  quiz_id: string;
  quiz_title: string;
  attempt_number: number;
  submitted_at: string | null;
  score_percent: number | null;
  result: string;
  time_taken_seconds: number | null;
}
export interface UserActivity {
  sessions: { id: string; device: string; ip_country: string | null; started_at: string | null; ended_at: string | null; duration_seconds: number | null }[];
  recent_lessons: { lesson_progress_id: string; lesson_id: string; lesson_title: string; lesson_type: string; course_id: string; course_title: string; updated_at: string | null; position_summary: string }[];
  scope: string;
}

export type BulkAction = 'transfer_department' | 'change_manager' | 'activate' | 'deactivate' | 'enrol';
export interface BulkActionResult {
  requested: number;
  succeeded: number;
  skipped: number;
  failed: number;
  skipped_details: { user_id: string; reason: string }[];
  failed_details: { user_id: string; reason: string }[];
  audit_batch_id: string | null;
  notification_id: string | null;
}
