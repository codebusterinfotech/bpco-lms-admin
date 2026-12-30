// src/app/features/audit/audit-view.ts: turns a saved audit row into words for the page.
import type { AuditLogRow, SignInRow } from '../../core/api/audit.api.service';
import { PRODUCT_NAME, brandName, brandText } from '../../core/brand/brand';

export interface AuditChange {
  field: string;
  /** Undefined when this field has no old value saved. */
  before?: string;
  after: string;
}

export interface AuditDetail {
  reason: string | null;
  changes: AuditChange[];
  /** At least one change has an old value, so the "Before" column is worth showing. */
  hasBefore: boolean;
}

const MAX_LENGTH = 300;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Words from a code: "user.password_set_by_admin" → "User password set by admin", maxUsers → "Max users". */
export function readable(code: string): string {
  const words = code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[._-]/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '(empty)';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

/** Only the fields that really changed. A value saved on one side only still shows. */
function diff(before: unknown, after: unknown): AuditChange[] {
  if (!isObject(before) || !isObject(after)) {
    if (isObject(after) && (before === null || before === undefined)) {
      return Object.entries(after).map(([k, v]) => ({ field: readable(k), after: show(v) }));
    }
    if (before === null && after === null) return [];
    return [{ field: 'Value', before: show(before), after: show(after) }];
  }
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: readable(k), before: show(before[k]), after: show(after[k]) }));
}

export function auditDetail(row: Pick<AuditLogRow, 'before_value' | 'after_value' | 'details'>): AuditDetail {
  const { reason, ...facts } = row.details ?? {};
  const changes: AuditChange[] = [
    ...diff(row.before_value ?? null, row.after_value ?? null),
    ...Object.entries(facts).map(([k, v]) => ({ field: readable(k), after: show(v) })),
  ];
  return {
    reason: typeof reason === 'string' && reason ? reason : null,
    changes,
    hasBefore: changes.some((c) => c.before !== undefined),
  };
}

// ---- OP71: words for the two tabs (one map each; fallback = the code made readable) ----

/** Areas ("category") a change row can have, in the order of the Area filter. */
export const AREAS: Record<string, string> = {
  user: 'Users',
  department: 'Departments',
  cohort: 'Cohorts',
  course: 'Courses',
  module: 'Modules',
  lesson: 'Lessons',
  quiz: 'Quiz',
  enrolment: 'Enrolments',
  certificate: 'Certificates',
  tenant_config: 'Settings',
  branding: 'Logo',
  export: 'Exports',
  org: 'Workspace',
};

/** The areas an instructor's rows can be in (rows of their own courses). */
export const COURSE_AREAS = ['course', 'module', 'lesson', 'quiz', 'enrolment', 'certificate'];

export function areaWord(category: string): string {
  return AREAS[category] ?? readable(category);
}

const ACTIONS: Record<string, string> = {
  'enrolment.assigned': 'Learners enrolled',
  'enrolment.audience_changed': 'Course given by designation',
  'enrolment.cancelled': 'Enrolment cancelled',
  'enrolment.due_date_changed': 'Due date changed',
  'enrolment.due_date_changed_bulk': 'Due dates changed',
  'enrolment.re_enrolled': 'Re-enrolled',
  'enrolment.reminder_sent': 'Reminder sent',
  'courses.reordered': 'Course order changed',
  'modules.reordered': 'Modules reordered',
  'lessons.reordered': 'Lessons reordered',
  'course.collaborator_added': 'Co-instructor added',
  'course.collaborator_removed': 'Co-instructor removed',
  'course.owner_reassigned': 'Course owner changed',
  'course.updated': 'Course edited',
  'module.updated': 'Module edited',
  'lesson.updated': 'Lesson edited',
  'lesson.content_uploaded': 'Lesson content uploaded',
  'quiz.question_added': 'Question added',
  'quiz.question_updated': 'Question edited',
  'quiz.question_deleted': 'Question deleted',
  'quiz.questions_reordered': 'Questions reordered',
  'quiz.settings_updated': 'Quiz settings changed',
  'quiz.extra_attempt_granted': 'One more attempt given',
  'quiz.settings_applied_to_course': 'Quiz settings applied to the course',
  'certificate_template.updated': 'Certificate design changed',
  'certificate_signatory.added': 'Signatory added',
  'certificate_signatory.updated': 'Signatory edited',
  'certificate_signatory.removed': 'Signatory removed',
  'certificate_signatory.signature_uploaded': 'Signature uploaded',
  'settings.updated': 'Settings changed',
  'branding.logo_uploaded': 'Logo uploaded',
  'branding.logo_removed': 'Logo removed',
  'export.created': 'Report exported',
  'users.import': 'Users imported',
  'user.invited': 'User invited',
  'user.created_with_password': 'User added with a password',
  'user.invite_resent': 'Invite sent again',
  'user.invite_accepted': 'Invite accepted',
  'user.activated_by_sso': 'Activated by the company app (SSO)', // SW17: the first sign-in link of an invited person
  'user.role_assigned': 'Role given',
  'user.role_removed': 'Role removed',
  'user.designation_assigned': 'Designation given',
  'user.designation_removed': 'Designation removed',
  'user.email_changed': 'Email changed',
  'user.profile_updated_admin': 'Profile edited by an admin',
  'user.profile_updated_self': 'Own profile edited',
  'user.password_set_by_admin': 'Password set by an admin',
  'user.password_reset_triggered': 'Password reset link sent',
  'user.two_factor_disabled_by_admin': 'Two-step verification turned off by an admin',
  'workspace.created': 'Workspace created',
  'workspace.status_changed': 'Workspace status changed',
  'workspace.limits_changed': 'Plan limits changed',
  'workspace.deleted': 'Workspace deleted',
};

export function actionWord(action: string): string {
  return ACTIONS[action] ?? readable(action);
}

/** "Safety Basics → Fire exits": the course first when the item sits inside one. */
export function itemWord(row: Pick<AuditLogRow, 'category' | 'entity_label' | 'course_title'>): string {
  const label = row.entity_label?.trim() || null;
  const course = row.course_title?.trim() || null;
  if (course && row.category !== 'course' && label && label !== course) return `${course} → ${label}`;
  return label ?? course ?? '—';
}

export interface RoleBadge {
  label: string;
  /** CSS modifier: admin, instructor, manager, eh, plain. */
  kind: string;
}

/** SW60: who made a change from our side: ElevityHub, or in a client copy just the support team. */
export const supportTeam = (): string => (brandName() ? 'Support team' : PRODUCT_NAME);

/** SW60: the shared sign-in page. A client copy has none, so an old row never names our address. */
const centralPage = (): string => (brandName() ? 'the shared sign-in page' : 'app.elevityhub.com');

const ROLES: Record<string, RoleBadge> = {
  tenant_admin: { label: 'Admin', kind: 'admin' },
  instructor: { label: 'Instructor', kind: 'instructor' },
  manager: { label: 'Manager', kind: 'manager' },
  learner: { label: 'Learner', kind: 'plain' },
  system: { label: 'System', kind: 'plain' },
};

/** Null = a row saved before OP71, when no role was kept (shown as "—"). */
export function roleBadge(role: string | null): RoleBadge | null {
  if (!role) return null;
  if (role === 'elevityhub') return { label: supportTeam(), kind: 'eh' };
  return ROLES[role] ?? { label: readable(role), kind: 'plain' };
}

/** "Sign-ins", "Locks"…: the Sign-in tab's event filter (API `group`). */
export const SIGN_IN_GROUPS = [
  { value: 'sign_in', label: 'Sign-ins' },
  { value: 'lock', label: 'Locks' },
  { value: 'sign_out', label: 'Sign-outs' },
  { value: 'password', label: 'Password' },
  { value: 'two_factor', label: 'Two-step verification' },
];

const REASONS: Record<string, string> = {
  wrong_password: 'wrong password',
  no_user: 'no account here',
  locked: 'sign-in is locked',
  wrong_auth_method: 'this sign-in method is not allowed',
  google_email_mismatch: 'the Google account does not match',
  captcha: 'security check not passed',
  deactivated: 'account deactivated',
  invite_pending: 'invite not accepted yet',
  workspace_blocked: 'workspace paused',
  wrong_code: 'wrong code',
  expired_code: 'the link or code has expired',
  token_reuse: 'an old sign-in token was used again',
};

const reasonWord = (reason: string | null): string => (reason ? (REASONS[reason] ?? readable(reason).toLowerCase()) : '');

/** 1st, 2nd, 3rd, 4th… 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const ends: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (ends[n % 10] ?? 'th');
  return `${n}${suffix}`;
}

const EVENTS: Record<string, string> = {
  sign_in: 'Signed in',
  sign_out: 'Signed out',
  sign_out_all: 'Signed out of every device',
  session_ended: 'Session ended for safety',
  password_reset_requested: 'Asked for a password reset link',
  password_reset: 'New password set from the reset link',
  password_change_code_sent: 'Asked for a code to change the password',
  password_changed: 'Password changed',
  two_factor_verify: 'Two-step code accepted',
  two_factor_setup: 'Started setting up two-step verification',
  two_factor_enabled: 'Two-step verification turned on',
  two_factor_disabled: 'Two-step verification turned off',
  recovery_codes_new: 'New recovery codes made',
  two_factor_reset_requested: 'Asked to reset two-step verification',
  two_factor_reset_confirmed: 'Two-step reset confirmed by email',
  two_factor_reset_cancelled: 'Two-step reset cancelled',
  two_factor_reset_approved: 'Two-step reset approved by ElevityHub support',
  two_factor_reset_done: 'Two-step verification reset',
};

/** What failed, for "… failed: reason". */
const FAILED: Record<string, string> = {
  sign_in: 'Sign-in failed',
  password_reset: 'Password reset failed',
  password_changed: 'Password change failed',
  two_factor_verify: 'Two-step code failed',
};

const eventName = (event: string): string | undefined => EVENTS[event] && brandText(EVENTS[event]);

/** "Sign-in failed at app.elevityhub.com: wrong password (5th try)". */
export function eventWord(row: Pick<SignInRow, 'event' | 'result' | 'reason' | 'attempt_no' | 'source' | 'method'>): string {
  if (row.event === 'account_locked') {
    const codes = row.method === 'code' || row.method === 'recovery_code';
    return `Sign-in locked: too many wrong ${codes ? 'codes' : 'passwords'}`;
  }
  if (row.result === 'failed') {
    const where = row.event === 'sign_in' && row.source === 'central' ? ` at ${centralPage()}` : '';
    const head = `${FAILED[row.event] ?? `${eventName(row.event) ?? readable(row.event)} failed`}${where}`;
    const why = reasonWord(row.reason);
    const tryNo = row.attempt_no ? ` (${ordinal(row.attempt_no)} try)` : '';
    return why ? `${head}: ${why}${tryNo}` : `${head}${tryNo}`;
  }
  const base = eventName(row.event) ?? readable(row.event);
  return row.event === 'session_ended' && row.reason ? `${base}: ${reasonWord(row.reason)}` : base;
}

export interface ResultBadge {
  label: 'Success' | 'Failed' | 'Done';
  kind: 'ok' | 'bad' | 'info';
}

/** Success / Failed for a sign-in or a code; a grey "Done" for things that just happened (user 2a). */
export function resultBadge(row: Pick<SignInRow, 'event' | 'result'>): ResultBadge {
  if (row.result === 'failed') return { label: 'Failed', kind: 'bad' };
  if (row.event === 'sign_in' || row.event === 'two_factor_verify') return { label: 'Success', kind: 'ok' };
  return { label: 'Done', kind: 'info' };
}

/** How it came in: "Password", "Google", "Open workspace" from billing… "—" when nothing applies. */
export function howWord(row: Pick<SignInRow, 'event' | 'method'>): string {
  switch (row.method) {
    case 'password':
      return 'Password';
    case 'google':
      return 'Google';
    case 'sso':
      return 'Company app (SSO)'; // SW17: came in signed in from the client's own app
    case 'portal':
      return '"Open workspace" from billing';
    case 'switch':
      return 'Workspace switch';
    case 'code':
      return row.event.startsWith('password') ? 'Emailed code' : 'Code';
    case 'recovery_code':
      return 'Recovery code';
    case 'link':
      return 'Emailed link';
    case null:
      return '—';
    default:
      return readable(row.method);
  }
}

/** The sign-in panel's facts: page, try, what happened next, other saved details. */
export function signInFacts(row: SignInRow, host: string): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  if (row.source === 'workspace') facts.push({ label: 'Sign-in page', value: `This workspace (${host})` });
  if (row.source === 'central') facts.push({ label: 'Sign-in page', value: centralPage() });
  if (row.attempt_no) {
    const what = row.reason === 'wrong_code' ? 'wrong code' : 'wrong password';
    facts.push({ label: 'Try', value: `${ordinal(row.attempt_no)} ${what} in a row` });
  }
  if (row.locked_after) facts.push({ label: 'What happened next', value: 'Sign-in was locked after this try' });
  for (const [k, v] of Object.entries(row.details ?? {})) facts.push({ label: readable(k), value: show(v) });
  return facts;
}

/** "Chrome on Windows"; the API's fallback "a browser on an unknown device" starts with a capital here. */
export function deviceWord(device: string | null): string {
  return device ? device.charAt(0).toUpperCase() + device.slice(1) : '—';
}
