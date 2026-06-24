// src/app/layout/admin-layout/admin-layout.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { TenantContextService } from '../../core/tenant/tenant-context.service';
import { AuthService } from '../../core/auth/auth.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Sakai-derived admin shell: collapsible sidebar + topbar + scrollable content.
 * Wraps every protected admin route (see docs/01-admin-ui-setup.md §7.1).
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent {
  private tenantCtx = inject(TenantContextService);
  private auth = inject(AuthService);
  private router = inject(Router);

  readonly collapsed = signal(false);
  readonly subdomain = this.tenantCtx.subdomain ?? 'workspace';
  readonly userName = computed(() => this.auth.currentUser()?.name ?? 'Admin');

  readonly navGroups: NavGroup[] = [
    {
      label: 'Overview',
      items: [{ label: 'Dashboard', icon: 'pi pi-home', route: '/' }],
    },
    {
      label: 'People',
      items: [
        { label: 'Users', icon: 'pi pi-users', route: '/users' },
        { label: 'Departments', icon: 'pi pi-sitemap', route: '/departments' },
        { label: 'Cohorts', icon: 'pi pi-th-large', route: '/cohorts' },
      ],
    },
    {
      label: 'Content',
      items: [{ label: 'Courses', icon: 'pi pi-book', route: '/courses' }],
    },
    {
      label: 'Enrolments',
      items: [
        { label: 'Enrolments', icon: 'pi pi-check-square', route: '/enrolments' },
      ],
    },
    {
      label: 'Settings',
      items: [
        {
          label: 'Notifications',
          icon: 'pi pi-bell',
          route: '/notifications-settings',
        },
        { label: 'Settings', icon: 'pi pi-cog', route: '/settings' },
      ],
    },
  ];

  toggleSidebar(): void {
    this.collapsed.update((c) => !c);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
