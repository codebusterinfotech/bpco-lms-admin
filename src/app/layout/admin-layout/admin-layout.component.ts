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
  key: string; // selects the inline SVG icon (see template @switch)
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
  readonly menuOpen = signal(false);
  readonly subdomain = this.tenantCtx.subdomain ?? 'workspace';
  readonly userName = computed(() => this.auth.currentUser()?.name ?? 'Admin');
  readonly userEmail = computed(() => this.auth.currentUser()?.email ?? '');

  /** Workspace chip in the topbar (tenant name + its initial). */
  readonly workspaceName = computed(
    () => this.auth.me()?.tenant.name ?? this.subdomain,
  );
  readonly workspaceInitial = computed(() =>
    (this.workspaceName().charAt(0) || 'W').toUpperCase(),
  );
  /** User avatar initials (up to two). */
  readonly userInitials = computed(() => {
    const parts = this.userName().trim().split(/\s+/);
    const initials = (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
    return (initials || 'A').toUpperCase();
  });

  // Mirrors admin-ui-packet/mockups/departments-list-desktop.html sidebar.
  readonly navGroups: NavGroup[] = [
    {
      label: 'Workspace',
      items: [
        { label: 'Dashboard', key: 'dashboard', route: '/' },
        { label: 'Users', key: 'users', route: '/users' },
        { label: 'Departments', key: 'departments', route: '/departments' },
        { label: 'Cohorts', key: 'cohorts', route: '/cohorts' },
      ],
    },
    {
      label: 'Content',
      items: [{ label: 'Courses', key: 'courses', route: '/courses' }],
    },
    {
      label: 'Settings',
      items: [
        { label: 'Workspace settings', key: 'settings', route: '/settings' },
      ],
    },
  ];

  toggleSidebar(): void {
    this.collapsed.update((c) => !c);
  }

  toggleUserMenu(): void {
    this.menuOpen.update((o) => !o);
  }

  async logout(): Promise<void> {
    this.menuOpen.set(false);
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
