import { Routes } from '@angular/router';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { adminRoleGuard, adminOnlyGuard, auditGuard, courseAuthorGuard, guestGuard, managerGuard, pausedPageGuard } from './core/auth/role.guard';
import { certificatesGuard } from './core/tenant/certificates';
import { pendingChangesGuard } from './core/guards/pending-changes.guard';

export const routes: Routes = [
  // Protected admin surfaces — wrapped in AdminLayout, guarded by role.
  // This block OWNS the empty root path: '/' resolves to the dashboard, the
  // guard runs, and an unauthenticated user is redirected to /login.
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [adminRoleGuard],
    children: [
      {
        path: '',
        title: 'Dashboard · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'activity',
        title: 'Activity · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/dashboard/activity.component').then(
            (m) => m.ActivityComponent,
          ),
      },
      {
        path: 'users',
        title: 'Users · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/users.component').then(
            (m) => m.UsersComponent,
          ),
      },
      {
        path: 'users/import',
        title: 'Import people · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-import.component').then((m) => m.UserImportComponent),
      },
      {
        path: 'users/invite',
        title: 'Invite user · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-invite.component').then(
            (m) => m.UserInviteComponent,
          ),
      },
      {
        path: 'users/:id/edit',
        title: 'Edit user · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-edit.component').then(
            (m) => m.UserEditComponent,
          ),
      },
      {
        path: 'users/:id',
        title: 'User detail · ElevityHub Admin',
        loadComponent: () =>
          import('./features/users/user-detail.component').then(
            (m) => m.UserDetailComponent,
          ),
      },
      {
        path: 'departments',
        title: 'Departments · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/departments/departments.component').then(
            (m) => m.DepartmentsComponent,
          ),
      },
      {
        path: 'designations',
        title: 'Designations · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/designations/designations.component').then((m) => m.DesignationsComponent),
      },
      {
        path: 'cohorts',
        title: 'Cohorts · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohorts.component').then(
            (m) => m.CohortsComponent,
          ),
      },
      {
        path: 'cohorts/new',
        title: 'New cohort · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/edit',
        title: 'Edit cohort · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/members',
        title: 'Cohort members · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-members.component').then(
            (m) => m.CohortMembersComponent,
          ),
      },
      {
        path: 'courses',
        title: 'Courses · ElevityHub Admin',
        canActivate: [courseAuthorGuard],
        loadComponent: () =>
          import('./features/courses/list/courses.component').then(
            (m) => m.CoursesComponent,
          ),
      },
      {
        path: 'course-categories',
        title: 'Course categories · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/courses/categories/categories.component').then(
            (m) => m.CategoriesComponent,
          ),
      },
      {
        path: 'courses/:id',
        title: 'Course builder · ElevityHub Admin',
        canActivate: [courseAuthorGuard],
        canDeactivate: [pendingChangesGuard],
        loadComponent: () =>
          import('./features/courses/builder/course-builder.component').then(
            (m) => m.CourseBuilderComponent,
          ),
      },
      {
        path: 'courses/:id/enrolments/:enrolmentId',
        title: 'Enrolment detail · ElevityHub Admin',
        canActivate: [courseAuthorGuard],
        loadComponent: () =>
          import('./features/courses/enrolments/learner-enrolment-detail.component').then(
            (m) => m.LearnerEnrolmentDetailComponent,
          ),
      },
      {
        path: 'my-team',
        title: 'My Team · ElevityHub Admin',
        canActivate: [managerGuard], // OP221
        loadComponent: () =>
          import('./features/my-team/manager-dashboard.component').then((m) => m.ManagerDashboardComponent),
      },
      {
        path: 'my-team/roster',
        title: 'Team Roster · ElevityHub Admin',
        canActivate: [managerGuard], // OP221
        loadComponent: () =>
          import('./features/my-team/team-roster.component').then((m) => m.TeamRosterComponent),
      },
      {
        path: 'enrol/team',
        title: 'Enrol Team · ElevityHub Admin',
        canActivate: [managerGuard], // OP221
        loadComponent: () =>
          import('./features/my-team/manager-enrol-wizard.component').then((m) => m.ManagerEnrolWizardComponent),
      },
      {
        path: 'reports',
        title: 'Reports Hub · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/reports-hub.component').then((m) => m.ReportsHubComponent),
      },
      {
        path: 'reports/learner-progress',
        title: 'Learner Progress · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/learner-progress-report.component').then((m) => m.LearnerProgressReportComponent),
      },
      {
        path: 'reports/department-summary',
        title: 'Department Summary · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/department-summary-report.component').then((m) => m.DepartmentSummaryReportComponent),
      },
      {
        path: 'reports/overdue-at-risk',
        title: 'Overdue and At-Risk · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/overdue-at-risk-report.component').then((m) => m.OverdueAtRiskReportComponent),
      },
      {
        path: 'reports/quiz-performance',
        title: 'Quiz Performance · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/quiz-performance-report.component').then((m) => m.QuizPerformanceReportComponent),
      },
      {
        path: 'reports/certificate-issuance',
        title: 'Certificate Issuance · ElevityHub Admin',
        canActivate: [certificatesGuard('/reports')], // SW56
        loadComponent: () =>
          import('./features/certificates/certificate-issuance-report.component').then((m) => m.CertificateIssuanceReportComponent),
      },
      {
        path: 'reports/:type',
        title: 'Report · ElevityHub Admin',
        loadComponent: () =>
          import('./features/reports/report-viewer.component').then((m) => m.ReportViewerComponent),
      },
      {
        path: 'notifications-settings',
        title: 'Notification settings · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import(
            './features/notifications/notifications-settings.component'
          ).then((m) => m.NotificationsSettingsComponent),
      },
      {
        path: 'settings/certificates',
        title: 'Certificates · ElevityHub Admin',
        canActivate: [certificatesGuard('/settings'), adminOnlyGuard] /* SW56 */,
        loadComponent: () =>
          import('./features/certificates/certificates-settings.component').then((m) => m.CertificatesSettingsComponent),
      },
      {
        path: 'settings/security',
        title: 'Security · ElevityHub Admin',
        loadComponent: () =>
          import('./features/settings/security/security.component').then(
            (m) => m.SecurityComponent,
          ),
      },
      {
        path: 'settings',
        title: 'General settings · ElevityHub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/settings/settings.component').then(
            (m) => m.SettingsComponent,
          ),
      },
      {
        path: 'audit',
        title: 'Audit log · ElevityHub Admin',
        canActivate: [auditGuard], // OP71: admin, instructor or manager
        loadComponent: () =>
          import('./features/audit/audit.component').then(
            (m) => m.AuditComponent,
          ),
      },
      {
        // OP97: the admin guide, for every role that can open the admin panel (parent guard only).
        path: 'guide',
        title: 'Guide · ElevityHub Admin',
        loadComponent: () => import('./features/guide/guide-page.component').then((m) => m.GuidePageComponent),
      },
      {
        path: 'guide/:topic',
        title: 'Guide · ElevityHub Admin',
        loadComponent: () => import('./features/guide/guide-page.component').then((m) => m.GuidePageComponent),
      },
    ],
  },

  // Auth surfaces — centered card on slate, no role check. These are non-empty
  // paths; the router reaches them by backtracking past the AdminLayout route
  // (whose children don't match e.g. 'login').
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      {
        path: 'login',
        title: 'Sign in · ElevityHub Admin',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/login/login.component').then(
            (m) => m.LoginComponent,
          ),
      },
      {
        path: 'forgot-password',
        title: 'Forgot password · ElevityHub Admin',
        loadComponent: () =>
          import(
            './features/auth/forgot-password/forgot-password.component'
          ).then((m) => m.ForgotPasswordComponent),
      },
      {
        path: 'reset-password',
        title: 'Reset password · ElevityHub Admin',
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password.component').then(
            (m) => m.ResetPasswordComponent,
          ),
      },
      {
        // Workspace paused: the admin's only page (BP-1.7).
        path: 'paused',
        title: 'Workspace paused · ElevityHub Admin',
        canActivate: [pausedPageGuard],
        loadComponent: () =>
          import('./features/auth/paused/paused.component').then((m) => m.PausedComponent),
      },
      {
        path: 'forbidden',
        title: 'Access denied · ElevityHub Admin',
        loadComponent: () =>
          import('./features/auth/forbidden/forbidden.component').then(
            (m) => m.ForbiddenComponent,
          ),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
