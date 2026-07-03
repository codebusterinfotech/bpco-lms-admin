import { Routes } from '@angular/router';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { adminRoleGuard } from './core/auth/role.guard';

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
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'users',
        title: 'Users · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/users/users.component').then(
            (m) => m.UsersComponent,
          ),
      },
      {
        path: 'users/invite',
        title: 'Invite user · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/users/user-invite.component').then(
            (m) => m.UserInviteComponent,
          ),
      },
      {
        path: 'users/:id/edit',
        title: 'Edit user · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/users/user-edit.component').then(
            (m) => m.UserEditComponent,
          ),
      },
      {
        path: 'departments',
        title: 'Departments · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/departments/departments.component').then(
            (m) => m.DepartmentsComponent,
          ),
      },
      {
        path: 'cohorts',
        title: 'Cohorts · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/cohorts/cohorts.component').then(
            (m) => m.CohortsComponent,
          ),
      },
      {
        path: 'cohorts/new',
        title: 'New cohort · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/edit',
        title: 'Edit cohort · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/cohorts/cohort-form.component').then(
            (m) => m.CohortFormComponent,
          ),
      },
      {
        path: 'cohorts/:id/members',
        title: 'Cohort members · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/cohorts/cohort-members.component').then(
            (m) => m.CohortMembersComponent,
          ),
      },
      {
        path: 'courses',
        title: 'Courses · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/courses/list/courses.component').then(
            (m) => m.CoursesComponent,
          ),
      },
      {
        path: 'course-categories',
        title: 'Course categories · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/courses/categories/categories.component').then(
            (m) => m.CategoriesComponent,
          ),
      },
      {
        path: 'courses/:id',
        title: 'Course builder · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/courses/builder/course-builder.component').then(
            (m) => m.CourseBuilderComponent,
          ),
      },
      {
        path: 'courses/:id/enrolments/:enrolmentId',
        title: 'Enrolment detail · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/courses/enrolments/learner-enrolment-detail.component').then(
            (m) => m.LearnerEnrolmentDetailComponent,
          ),
      },
      {
        path: 'enrolments',
        title: 'Enrolments · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/enrolments/enrolments.component').then(
            (m) => m.EnrolmentsComponent,
          ),
      },
      {
        path: 'notifications-settings',
        title: 'Notification settings · Elevity Hub Admin',
        loadComponent: () =>
          import(
            './features/notifications/notifications-settings.component'
          ).then((m) => m.NotificationsSettingsComponent),
      },
      {
        path: 'settings',
        title: 'Workspace settings · Elevity Hub Admin',
        loadComponent: () =>
          import('./features/settings/settings.component').then(
            (m) => m.SettingsComponent,
          ),
      },
      {
        path: 'audit',
        title: 'Audit log · Elevity Hub Admin',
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
