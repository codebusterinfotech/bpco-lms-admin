import { Routes } from '@angular/router';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { adminRoleGuard, adminOnlyGuard, pausedPageGuard } from './core/auth/role.guard';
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
        title: 'Dashboard · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'activity',
        title: 'Activity · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/dashboard/activity.component').then(
            (m) => m.ActivityComponent,
          ),
      },
      {
        path: 'users',
        title: 'Users · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/users.component').then(
            (m) => m.UsersComponent,
          ),
      },
      {
        path: 'users/import',
        title: 'Import people · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-import.component').then((m) => m.UserImportComponent),
      },
      {
        path: 'users/invite',
        title: 'Invite user · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-invite.component').then(
            (m) => m.UserInviteComponent,
          ),
      },
      {
        path: 'users/:id/edit',
        title: 'Edit user · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/users/user-edit.component').then(
            (m) => m.UserEditComponent,
          ),
      },
      {
        path: 'users/:id',
        title: 'User detail · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/users/user-detail.component').then(
            (m) => m.UserDetailComponent,
          ),
      },
      {
        path: 'departments',
        title: 'Departments · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/departments/departments.component').then(
            (m) => m.DepartmentsComponent,
          ),
      },
      {
        path: 'cohorts',
        title: 'Cohorts · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohorts.component').then(
            (m) => m.CohortsComponent,
          ),
      },
      {
        path: 'cohorts/new',
        title: 'New cohort · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/edit',
        title: 'Edit cohort · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/members',
        title: 'Cohort members · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/cohorts/cohort-members.component').then(
            (m) => m.CohortMembersComponent,
          ),
      },
      {
        path: 'courses',
        title: 'Courses · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/courses/list/courses.component').then(
            (m) => m.CoursesComponent,
          ),
      },
      {
        path: 'course-categories',
        title: 'Course categories · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/courses/categories/categories.component').then(
            (m) => m.CategoriesComponent,
          ),
      },
      {
        path: 'courses/:id',
        title: 'Course builder · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        canDeactivate: [pendingChangesGuard],
        loadComponent: () =>
          import('./features/courses/builder/course-builder.component').then(
            (m) => m.CourseBuilderComponent,
          ),
      },
      {
        path: 'courses/:id/enrolments/:enrolmentId',
        title: 'Enrolment detail · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/courses/enrolments/learner-enrolment-detail.component').then(
            (m) => m.LearnerEnrolmentDetailComponent,
          ),
      },
      {
        path: 'my-team',
        title: 'My Team · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/my-team/manager-dashboard.component').then((m) => m.ManagerDashboardComponent),
      },
      {
        path: 'my-team/roster',
        title: 'Team Roster · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/my-team/team-roster.component').then((m) => m.TeamRosterComponent),
      },
      {
        path: 'enrol/team',
        title: 'Enrol Team · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/my-team/manager-enrol-wizard.component').then((m) => m.ManagerEnrolWizardComponent),
      },
      {
        path: 'reports',
        title: 'Reports Hub · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/reports-hub.component').then((m) => m.ReportsHubComponent),
      },
      {
        path: 'reports/learner-progress',
        title: 'Learner Progress · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/learner-progress-report.component').then((m) => m.LearnerProgressReportComponent),
      },
      {
        path: 'reports/department-summary',
        title: 'Department Summary · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/department-summary-report.component').then((m) => m.DepartmentSummaryReportComponent),
      },
      {
        path: 'reports/overdue-at-risk',
        title: 'Overdue and At-Risk · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/overdue-at-risk-report.component').then((m) => m.OverdueAtRiskReportComponent),
      },
      {
        path: 'reports/quiz-performance',
        title: 'Quiz Performance · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/quiz-performance-report.component').then((m) => m.QuizPerformanceReportComponent),
      },
      {
        path: 'reports/certificate-issuance',
        title: 'Certificate Issuance · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/certificates/certificate-issuance-report.component').then((m) => m.CertificateIssuanceReportComponent),
      },
      {
        path: 'reports/:type',
        title: 'Report · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/reports/report-viewer.component').then((m) => m.ReportViewerComponent),
      },
      {
        path: 'enrolments',
        title: 'Enrolments · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/enrolments/enrolments.component').then(
            (m) => m.EnrolmentsComponent,
          ),
      },
      {
        path: 'notifications-settings',
        title: 'Notification settings · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import(
            './features/notifications/notifications-settings.component'
          ).then((m) => m.NotificationsSettingsComponent),
      },
      {
        path: 'settings/certificates',
        title: 'Certificates · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/certificates/certificates-settings.component').then((m) => m.CertificatesSettingsComponent),
      },
      {
        path: 'settings/security',
        title: 'Security · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/settings/security/security.component').then(
            (m) => m.SecurityComponent,
          ),
      },
      {
        path: 'settings',
        title: 'Workspace settings · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/settings/settings.component').then(
            (m) => m.SettingsComponent,
          ),
      },
      {
        path: 'audit',
        title: 'Audit log · Elevity Hub Admin',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/audit/audit.component').then(
            (m) => m.AuditComponent,
          ),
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
        title: 'Sign in · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/auth/login/login.component').then(
            (m) => m.LoginComponent,
          ),
      },
      {
        path: 'forgot-password',
        title: 'Forgot password · Elevity Hub Admin',
        loadComponent: () =>
          import(
            './features/auth/forgot-password/forgot-password.component'
          ).then((m) => m.ForgotPasswordComponent),
      },
      {
        path: 'reset-password',
        title: 'Reset password · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password.component').then(
            (m) => m.ResetPasswordComponent,
          ),
      },
      {
        // Workspace paused: the admin's only page (BP-1.7).
        path: 'paused',
        title: 'Workspace paused · Elevity Hub Admin',
        canActivate: [pausedPageGuard],
        loadComponent: () =>
          import('./features/auth/paused/paused.component').then((m) => m.PausedComponent),
      },
      {
        path: 'forbidden',
        title: 'Access denied · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/auth/forbidden/forbidden.component').then(
            (m) => m.ForbiddenComponent,
          ),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
